import { readFile } from "node:fs/promises";
import path from "node:path";
import SaxonJS from "saxon-js";
import { memoryPages, validateXML } from "xmllint-wasm";
import { describe, expect, it } from "vitest";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import { runKositWithAdapter, type KositEngineAdapter } from "@/lib/kosit/engine";
import { ZUGFERD_MANIFEST_SHA256 } from "@/lib/kosit/pinned";
import { extractEmbeddedXml } from "@/lib/pdf-extractor";
import { createInitialGeneratorDraft, type GeneratorDraft } from "./model";
import { serializeCii } from "./cii";
import { evaluateGirocode, girocodeFor, buildFacturXPdf } from "./pdfa3";
import { buildVerifiedFacturX } from "./facturx-export";
import { hashXml } from "./export";

const base = "public/zugferd/2026-11-pinned";
const adapter: KositEngineAdapter = {
  readBytes: async (rel) => { const b = await readFile(path.join(base, rel)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer; },
  readText: (rel) => readFile(path.join(base, rel), "utf8"),
  validateSchema: ({ xml, schema, preload }) => validateXML({ xml: { fileName: "invoice.xml", contents: xml }, schema, preload, maxMemoryPages: memoryPages.GiB }),
  transform: async (stylesheetInternal, sourceText) => (await SaxonJS.transform({ stylesheetInternal, sourceText, destination: "serialized" }, "async")).principalResult,
};
const assets = async () => ({ regular: new Uint8Array(await readFile("public/pdfa/LiberationSans-Regular.ttf")), bold: new Uint8Array(await readFile("public/pdfa/LiberationSans-Bold.ttf")), icc: new Uint8Array(await readFile("public/pdfa/sRGB-v2.icc")) });

function draft(): GeneratorDraft {
  return {
    ...createInitialGeneratorDraft(), format: "zugferd", invoiceNumber: "RE-2026-0042", issueDate: "2026-11-23", dueDate: "2026-12-07", buyerReference: "", orderReference: "BEST-42",
    seller: { name: "Malerbetrieb Müller", contactName: "Alex Müller", street: "Musterweg 12", postalCode: "60435", city: "Frankfurt am Main", countryCode: "DE", email: "rechnung@example.com", phone: "+49 69 123456", vatId: "DE123456789", taxNumber: "" },
    buyer: { name: "Bauherr Beispiel GmbH", contactName: "", street: "Hauptstraße 4", postalCode: "60311", city: "Frankfurt am Main", countryCode: "DE", email: "eingang@example.org", phone: "", vatId: "", taxNumber: "" },
    lines: [{ id: "1", description: "Malerarbeiten Treppenhaus & Flur", quantity: 2.5, unitCode: "HUR", unitNetPrice: 48.1234 }, { id: "2", description: "Fachbuch", quantity: 1, unitCode: "H87", unitNetPrice: 25, taxRate: 7 }],
    taxMode: "standard19", iban: "DE89 3704 0044 0532 0130 00", paymentReference: "", note: "Leistungszeitraum November <2026>",
  };
}
async function check(xml: string) {
  const r = await runKositWithAdapter(xml, adapter, () => undefined, ZUGFERD_MANIFEST_SHA256);
  return { profile: r.profileName, accepted: r.accepted, errors: r.findings.filter((f) => f.severity === "error").map((f) => `${f.ruleId}: ${f.message}`) };
}

describe("ZUGFeRD CII generator (EN 16931)", () => {
  const cases: Array<[string, (d: GeneratorDraft) => void]> = [
    ["mixed 19 % / 7 %", () => undefined],
    ["§ 19 UStG", (d) => { d.taxMode = "smallBusiness"; d.seller.vatId = ""; d.seller.taxNumber = "045/123/45678"; }],
    ["reverse charge EU", (d) => { d.taxMode = "reverseCharge"; d.buyer.countryCode = "AT"; d.buyer.vatId = "ATU12345678"; }],
    ["intra-community supply", (d) => { d.taxMode = "intraCommunity"; d.buyer.countryCode = "FR"; d.buyer.vatId = "FR12345678901"; d.deliveryDateMode = "specific"; d.deliveryDate = "2026-11-20"; }],
    ["empty contact name", (d) => { d.seller.contactName = ""; }],
    ["intra-community credit note 381", (d) => { d.documentType = "381"; d.precedingInvoiceNumber = "RE-2026-0041"; d.taxMode = "intraCommunity"; d.buyer.countryCode = "FR"; d.buyer.vatId = "FR12345678901"; d.deliveryDateMode = "specific"; d.deliveryDate = "2026-11-20"; }],
    ["credit note 381", (d) => { d.documentType = "381"; d.precedingInvoiceNumber = "RE-2026-0041"; d.precedingInvoiceDate = "2026-11-01"; }],
  ];
  for (const [label, mutate] of cases) {
    it(`passes the pinned FeRD EN 16931 checks: ${label}`, async () => {
      const d = draft(); mutate(d);
      const result = await check(serializeCii(d));
      expect(result.errors).toEqual([]);
      expect(result.profile).toBe("EN 16931");
      expect(result.accepted).toBe(true);
    }, 60_000);
  }
  it("does not inject the company as a contact person", () => {
    const d = draft(); d.seller.contactName = "";
    expect(serializeCii(d)).not.toContain("<ram:PersonName>");
  });
  it("rejects XML controls instead of silently stripping them", () => {
    const d = draft(); d.note = "Bad\u001btext";
    expect(() => serializeCii(d)).toThrow(RangeError);
  });
  it("keeps 4-decimal unit prices and EN 16931 totals", () => {
    const xml = serializeCii(draft());
    expect(xml).toContain("<ram:ChargeAmount>48.1234</ram:ChargeAmount>");
    expect(xml).toContain("<ram:LineTotalAmount>120.31</ram:LineTotalAmount>");
    expect(xml).toContain("<ram:DuePayableAmount>169.92</ram:DuePayableAmount>");
  });
  it("does not require a buyer reference (XRechnung-only rule)", () => {
    expect(() => serializeCii(draft())).not.toThrow();
  });
});

describe("PDF/A-3b hybrid assembly", () => {
  it("embeds the exact checked XML with PDF/A-3 structures", async () => {
    const xml = serializeCii(draft());
    const bytes = new TextEncoder().encode(xml);
    const pdf = await buildVerifiedFacturX(draft(), bytes, await hashXml(xml), await assets());
    const extracted = await extractEmbeddedXml(pdf);
    expect(new TextDecoder().decode(extracted.bytes)).toBe(xml);
    const doc = await PDFDocument.load(pdf);
    const cat = doc.catalog;
    expect(cat.lookup(PDFName.of("AF"), PDFArray).size()).toBe(1);
    const intent = cat.lookup(PDFName.of("OutputIntents"), PDFArray).lookup(0, PDFDict);
    expect(intent.get(PDFName.of("S"))).toBe(PDFName.of("GTS_PDFA1"));
    const xmp = new TextDecoder().decode((cat.lookup(PDFName.of("Metadata")) as unknown as PDFRawStream).contents);
    expect(xmp).toContain("<pdfaid:part>3</pdfaid:part>");
    expect(xmp).toContain("<fx:DocumentType>INVOICE</fx:DocumentType>");
    expect(xmp).toContain("<fx:ConformanceLevel>EN 16931</fx:ConformanceLevel>");
    expect(doc.context.trailerInfo.ID).toBeDefined();
  }, 30_000);
  it("refuses to build when the XML no longer matches the checked hash", async () => {
    const xml = serializeCii(draft());
    await expect(buildVerifiedFacturX(draft(), new TextEncoder().encode(`${xml} `), await hashXml(xml), await assets())).rejects.toThrow();
  });
  it("refuses a different visual draft even when the supplied XML hash is intact", async () => {
    const d = draft(); const xml = serializeCii(d);
    d.seller.name = "Different seller";
    await expect(buildVerifiedFacturX(d, new TextEncoder().encode(xml), await hashXml(xml), await assets())).rejects.toThrow("PDF-Angaben");
  });
  it("captures draft and bytes before async building and isolates later mutation", async () => {
    const d = draft(); const xml = serializeCii(d); const bytes = new TextEncoder().encode(xml);
    const pdfAssets = await assets(); const hash = await hashXml(xml);
    const pending = buildVerifiedFacturX(d, bytes, hash, pdfAssets);
    d.seller.name = "Changed during build";
    bytes[0] = 0;
    const pdf = await pending;
    const doc = await PDFDocument.load(pdf);
    expect(doc.getAuthor()).toBe("Malerbetrieb Müller");
    expect(new TextDecoder().decode((await extractEmbeddedXml(pdf)).bytes)).toBe(xml);
  });
  it("returns the same GiroCode result for display and PDF and exposes failures", () => {
    const d = draft();
    const result = evaluateGirocode(d, 169.92);
    expect(result?.ok).toBe(true);
    if (result?.ok) expect(girocodeFor(d, 169.92)).toBe(result.payload);
    d.paymentReference = "x".repeat(141);
    expect(evaluateGirocode(d, 169.92)).toMatchObject({ ok: false });
    expect(girocodeFor(d, 169.92)).toBeNull();
    d.girocode = false; expect(evaluateGirocode(d, 169.92)).toBeNull();
    d.girocode = true; d.documentType = "381"; expect(evaluateGirocode(d, 169.92)).toBeNull();
  });
  it("writes a sample for external PDF/A validation", async () => {
    const xml = serializeCii(draft());
    const pdf = await buildFacturXPdf(draft(), new TextEncoder().encode(xml), await assets(), new Date("2026-11-23T12:00:00Z"));
    const { writeFile, mkdir } = await import("node:fs/promises");
    await mkdir("/tmp/pdfa", { recursive: true });
    await writeFile("/tmp/pdfa/sample.pdf", pdf);
  });
});
