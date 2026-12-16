import { readFile } from "node:fs/promises";
import path from "node:path";
import SaxonJS from "saxon-js";
import { memoryPages, validateXML } from "xmllint-wasm";
import { describe, expect, it, vi } from "vitest";
import { runKositWithAdapter, type KositEngineAdapter } from "@/lib/kosit/engine";
import { PEPPOL_MANIFEST_SHA256 } from "@/lib/kosit/pinned";
import { parseInvoiceXml } from "@/lib/parser/xml-parser";
import { downloadValidatedExport, snapshotGeneratorDraft, hashXml, isExportCurrent, type ValidatedExport } from "./export";
import { createInitialGeneratorDraft, type GeneratorDraft } from "./model";
import { calculateGeneratorTotals, GeneratorValidationError, serializeXRechnung, SMALL_BUSINESS_EXEMPTION, validateGeneratorDraft } from "./xrechnung";

const adapter: KositEngineAdapter = {
  readBytes: async (relativePath) => {
    const bytes = await readFile(path.join("public/kosit/v2026-08-31", relativePath));
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  },
  readText: (relativePath) => readFile(path.join("public/kosit/v2026-08-31", relativePath), "utf8"),
  validateSchema: ({ xml, schema, preload }) => validateXML({ xml: { fileName: "invoice.xml", contents: xml }, schema, preload, maxMemoryPages: memoryPages.GiB }),
  transform: async (stylesheetInternal, sourceText) => (await SaxonJS.transform({ stylesheetInternal, sourceText, destination: "serialized" }, "async")).principalResult,
};

function exampleDraft(): GeneratorDraft {
  return {
    ...createInitialGeneratorDraft(),
    format: "xrechnung",
    invoiceNumber: "RE-2026-0042",
    issueDate: "2026-11-23",
    dueDate: "2026-12-07",
    buyerReference: "04011000-12345-67",
    orderReference: "BEST-42",
    seller: {
      name: "Malerbetrieb Beispiel",
      contactName: "Alex Beispiel",
      street: "Musterweg 12",
      postalCode: "60435",
      city: "Frankfurt am Main",
      countryCode: "DE",
      email: "rechnung@example.com",
      phone: "+49 69 123456",
      vatId: "DE123456789",
      taxNumber: "",
    },
    buyer: {
      name: "Bauherr Beispiel GmbH",
      contactName: "Erika Beispiel",
      street: "Hauptstraße 4",
      postalCode: "60311",
      city: "Frankfurt am Main",
      countryCode: "DE",
      email: "eingang@example.org",
      phone: "",
      vatId: "",
      taxNumber: "",
    },
    lines: [
      { id: "1", description: "Malerarbeiten", quantity: 2, unitCode: "HUR", unitNetPrice: 50 },
      { id: "2", description: "Material", quantity: 1, unitCode: "H87", unitNetPrice: 25 },
    ],
    taxMode: "standard19",
    iban: "DE89 3704 0044 0532 0130 00",
    paymentReference: "RE-2026-0042",
    note: "Lieferung & Ausführung <November>",
  };
}

describe("XRechnung generator", () => {
  it("calculates the concrete 19% totals and round-trips normalized data", () => {
    const draft = exampleDraft();
    expect(calculateGeneratorTotals(draft)).toMatchObject({ lineTotal: 125, taxTotal: 23.75, payable: 148.75, subtotals: [{ category: "S", rate: 19, taxableAmount: 125, taxAmount: 23.75 }] });
    const xml = serializeXRechnung(draft);
    const invoice = parseInvoiceXml(xml);
    expect(invoice.number).toBe("RE-2026-0042");
    expect(invoice.notes).toContain("Lieferung & Ausführung <November>");
    expect(invoice.payment.account).toMatchObject({ classification: "valid-iban", iban: "DE89370400440532013000" });
    expect(invoice.totals.payable).toBe(148.75);
  });

  it("calculates 7% and emits the mandatory §19 exemption reason", () => {
    const reduced = { ...exampleDraft(), taxMode: "reduced7" as const };
    expect(calculateGeneratorTotals(reduced)).toMatchObject({ taxTotal: 8.75, payable: 133.75, subtotals: [{ category: "S", rate: 7, taxableAmount: 125, taxAmount: 8.75 }] });
    const small = { ...exampleDraft(), taxMode: "smallBusiness" as const, seller: { ...exampleDraft().seller, vatId: "", taxNumber: "12/345/67890" } };
    const xml = serializeXRechnung(small);
    expect(xml).toContain("<cbc:ID>E</cbc:ID>");
    expect(xml).toContain(SMALL_BUSINESS_EXEMPTION);
    expect(calculateGeneratorTotals(small).taxTotal).toBe(0);
  });

  it("requires an explicit XRechnung seller contact point, never a company-name fallback", () => {
    const d = exampleDraft();
    d.seller.contactName = "";
    expect(validateGeneratorDraft(d).some((issue) => issue.includes("BR-DE-5"))).toBe(true);
    expect(() => serializeXRechnung(d)).toThrow(GeneratorValidationError);
  });

  it("does not invent a buyer contact name", () => {
    const d = exampleDraft();
    d.buyer.contactName = "";
    expect(serializeXRechnung(d)).not.toContain(`<cbc:Name>${d.buyer.name}</cbc:Name>`);
  });

  it("rejects illegal XML characters in UBL rather than changing the invoice", () => {
    const d = exampleDraft();
    d.note = "Text\u0000";
    expect(() => serializeXRechnung(d)).toThrow(RangeError);
  });

  it("deep-freezes a detached draft snapshot including visual branding", () => {
    const d = exampleDraft();
    const snapshot = snapshotGeneratorDraft(d);
    d.seller.name = "Changed";
    const firstLine = d.lines[0];
    if (!firstLine) throw new Error("Missing fixture line");
    firstLine.description = "Changed item";
    d.girocode = false;
    expect(snapshot.seller.name).toBe("Malerbetrieb Beispiel");
    expect(snapshot.lines[0]?.description).toBe("Malerarbeiten");
    expect(snapshot.girocode).toBe(true);
    expect(Object.isFrozen(snapshot.seller)).toBe(true);
    expect(Object.isFrozen(snapshot.lines[0])).toBe(true);
    expect(() => { snapshot.seller.name = "Changed"; }).toThrow();
  });

  it("requires an original delivery date for intra-community corrections and accepts it under KoSIT", async () => {
    const d = exampleDraft();
    d.documentType = "381"; d.precedingInvoiceNumber = "RE-2026-0041";
    d.taxMode = "intraCommunity"; d.buyer.countryCode = "FR"; d.buyer.vatId = "FR12345678901";
    expect(validateGeneratorDraft(d).some((issue) => issue.includes("BR-IC-11"))).toBe(true);
    d.deliveryDateMode = "specific"; d.deliveryDate = "2026-11-20";
    const result = await runKositWithAdapter(serializeXRechnung(d), adapter);
    expect(result.findings.filter((finding) => finding.severity === "error")).toEqual([]);
    expect(result.accepted).toBe(true);
  }, 30_000);

  it("rejects an invalid IBAN and missing required fields", () => {
    const draft = { ...exampleDraft(), iban: "DE00 0000 0000 0000 0000 00", invoiceNumber: "" };
    expect(validateGeneratorDraft(draft).some((issue) => issue.includes("IBAN"))).toBe(true);
    expect(() => serializeXRechnung(draft)).toThrow(GeneratorValidationError);
  });

  it("locks export when the XML or draft revision changes after validation", () => {
    const validated: ValidatedExport = {
      draftSnapshot: snapshotGeneratorDraft(exampleDraft()),
      revision: 4,
      xml: "<Invoice>old</Invoice>",
      xmlBytes: new TextEncoder().encode("<Invoice>old</Invoice>"),
      xmlSha256: "abc",
      result: { status: "completed", accepted: true, configurationVersion: "v2026-08-31", specification: "XRechnung 3.0.2", checkedAt: "2026-11-23", durationMs: 1, manifestSha256: "abc", findings: [] },
    };
    expect(isExportCurrent(validated, "<Invoice>old</Invoice>", 4)).toBe(true);
    expect(isExportCurrent(validated, "<Invoice>new</Invoice>", 4)).toBe(false);
    expect(isExportCurrent(validated, "<Invoice>old</Invoice>", 5)).toBe(false);
  });

  it("downloads the frozen validated bytes and rejects tampering", async () => {
    const xml = "<Invoice>validated</Invoice>";
    const validated: ValidatedExport = {
      draftSnapshot: snapshotGeneratorDraft(exampleDraft()),
      revision: 2,
      xml,
      xmlBytes: new TextEncoder().encode(xml),
      xmlSha256: await hashXml(xml),
      result: { status: "completed", accepted: true, configurationVersion: "v2026-08-31", specification: "XRechnung 3.0.2", checkedAt: "2026-11-23", durationMs: 1, manifestSha256: "abc", findings: [] },
    };
    const createObjectURL = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:validated");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);

    await expect(downloadValidatedExport(validated, "RE 42", () => ({ xml, revision: 2 }))).resolves.toBe(true);
    const blob = createObjectURL.mock.calls[0]?.[0];
    expect(blob).toBeInstanceOf(Blob);
    const downloadedText = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(blob as Blob);
    });
    expect(downloadedText).toBe(xml);

    let liveReads = 0;
    await expect(downloadValidatedExport(validated, "RE 42", () => ({ xml, revision: ++liveReads === 1 ? 2 : 3 }))).resolves.toBe(false);
    expect(createObjectURL).toHaveBeenCalledTimes(1);

    validated.xmlBytes[0] = 88;
    await expect(downloadValidatedExport(validated, "RE 42", () => ({ xml, revision: 2 }))).resolves.toBe(false);
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
  });

  for (const mode of ["standard19", "reduced7", "smallBusiness"] as const) {
    it(`passes official XRechnung rules in ${mode} mode`, async () => {
      const draft = exampleDraft();
      draft.taxMode = mode;
      if (mode === "smallBusiness") draft.seller = { ...draft.seller, vatId: "", taxNumber: "12/345/67890" };
      const result = await runKositWithAdapter(serializeXRechnung(draft), adapter);
      expect(result.status).toBe("completed");
      expect(result.findings.filter((finding) => finding.severity === "error")).toEqual([]);
      expect(result.accepted).toBe(true);
    }, 30_000);
  }
});

describe("Peppol BIS generation", () => {
  const peppolAdapter: KositEngineAdapter = {
    ...adapter,
    readBytes: async (relativePath) => {
      const bytes = await readFile(path.join("public/peppol/3.0.22", relativePath));
      return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    },
    readText: (relativePath) => readFile(path.join("public/peppol/3.0.22", relativePath), "utf8"),
  };
  const peppolDraft = (taxMode: GeneratorDraft["taxMode"]): GeneratorDraft => ({
    ...exampleDraft(),
    taxMode,
    format: "peppol",
    buyerReference: "KUNDE-7",
    orderReference: "",
    sellerEndpoint: { scheme: "9930", id: "DE123456789" },
    buyerEndpoint: { scheme: "0088", id: "4012345000009" },
  });
  for (const mode of ["standard19", "reduced7", "smallBusiness"] as const) {
    it(`passes the local Peppol rules in ${mode} mode`, async () => {
      const xml = serializeXRechnung(peppolDraft(mode));
      expect(xml).toContain("poacc:billing:3.0</cbc:CustomizationID>");
      const result = await runKositWithAdapter(xml, peppolAdapter, () => undefined, PEPPOL_MANIFEST_SHA256);
      expect(result.findings.filter((f) => f.severity === "error")).toEqual([]);
      expect(result.accepted).toBe(true);
    }, 60000);
  }
  it("requires a buyer reference for domestic German Peppol invoices (DE-R-015)", async () => {
    expect(validateGeneratorDraft(peppolDraft("standard19"))).toEqual([]);
    expect(validateGeneratorDraft({ ...peppolDraft("standard19"), buyerReference: "", orderReference: "BEST-42" }).join(" ")).toContain("DE-R-015");
  });
  it("rejects an endpoint that does not match its scheme", () => {
    expect(validateGeneratorDraft({ ...peppolDraft("standard19"), buyerEndpoint: { scheme: "9930", id: "4012345000009" } }).join(" ")).toContain("9930");
  });
  it("keeps 4-decimal unit prices and emits BT-31 and BT-32 separately", async () => {
    const draft = exampleDraft();
    draft.lines = [{ id: "1", description: "Kleinteile", quantity: 1000, unitCode: "H87", unitNetPrice: 0.1235 }];
    draft.seller = { ...draft.seller, taxNumber: "12/345/67890" };
    const xml = serializeXRechnung(draft);
    expect(xml).toContain(">0.1235</cbc:PriceAmount>");
    expect(xml).toContain(">123.50</cbc:LineExtensionAmount>");
    expect(xml).toContain("<cbc:CompanyID>DE123456789</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID>");
    expect(xml).toContain("<cbc:CompanyID>12/345/67890</cbc:CompanyID><cac:TaxScheme><cbc:ID>FC</cbc:ID>");
    const result = await runKositWithAdapter(xml, adapter);
    expect(result.findings.filter((finding) => finding.severity === "error")).toEqual([]);
    expect(result.accepted).toBe(true);
  }, 30_000);
});

describe("commercial credit notes and expanded VAT scenarios", () => {
  const peppolAdapter: KositEngineAdapter = {
    ...adapter,
    readBytes: async (relativePath) => {
      const bytes = await readFile(path.join("public/peppol/3.0.22", relativePath));
      return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    },
    readText: (relativePath) => readFile(path.join("public/peppol/3.0.22", relativePath), "utf8"),
  };
  const asPeppol = (draft: GeneratorDraft): GeneratorDraft => ({
    ...draft,
    format: "peppol",
    sellerEndpoint: { scheme: "9930", id: "DE123456789" },
    buyerEndpoint: draft.buyer.countryCode === "FR" ? { scheme: "9957", id: "FR12345678901" } : { scheme: "0088", id: "4012345000009" },
  });
  const checkOfficial = async (draft: GeneratorDraft) => {
    const xml = serializeXRechnung(draft);
    const result = draft.format === "peppol"
      ? await runKositWithAdapter(xml, peppolAdapter, () => undefined, PEPPOL_MANIFEST_SHA256)
      : await runKositWithAdapter(xml, adapter);
    expect(result.status).toBe("completed");
    expect(result.findings.filter((finding) => finding.severity === "error")).toEqual([]);
    expect(result.accepted).toBe(true);
    return xml;
  };

  it("requires BT-25 for a commercial credit note", () => {
    const draft = { ...exampleDraft(), documentType: "381" as const, precedingInvoiceNumber: "" };
    expect(validateGeneratorDraft(draft).join(" ")).toContain("BT-25");
    expect(() => serializeXRechnung(draft)).toThrow(GeneratorValidationError);
  });

  for (const format of ["xrechnung", "peppol"] as const) {
    it(`passes official ${format} credit-note rules with BillingReference and positive credited quantities`, async () => {
      let draft: GeneratorDraft = {
        ...exampleDraft(),
        documentType: "381",
        invoiceNumber: "RK-2026-0042",
        precedingInvoiceNumber: "RE-2026-0042",
        precedingInvoiceDate: "2026-11-01",
      };
      if (format === "peppol") draft = asPeppol(draft);
      const xml = await checkOfficial(draft);
      expect(xml).toContain('xmlns="urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2"');
      expect(xml).toContain("<cbc:CreditNoteTypeCode>381</cbc:CreditNoteTypeCode>");
      expect(xml).toContain("<cbc:ID>RE-2026-0042</cbc:ID><cbc:IssueDate>2026-11-01</cbc:IssueDate>");
      expect(xml).toContain("<cbc:CreditedQuantity unitCode=\"HUR\">2</cbc:CreditedQuantity>");
      expect(xml.indexOf("<cac:OrderReference>")).toBeLessThan(xml.indexOf("<cac:BillingReference>"));
      expect(xml).not.toContain("<cbc:DueDate>");
    }, 60_000);
  }

  it("passes official XRechnung rules with mixed 19% and 7% subtotals", async () => {
    const draft = exampleDraft();
    draft.lines = [
      { id: "1", description: "Arbeit", quantity: 1, unitCode: "HUR", unitNetPrice: 100, taxRate: 19 },
      { id: "2", description: "Ermäßigte Ware", quantity: 1, unitCode: "H87", unitNetPrice: 50, taxRate: 7 },
    ];
    const xml = await checkOfficial(draft);
    expect(calculateGeneratorTotals(draft)).toMatchObject({ lineTotal: 150, taxTotal: 22.5, payable: 172.5 });
    expect(xml.match(/<cac:TaxSubtotal>/g)).toHaveLength(2);
    expect(xml).toContain('<cbc:TaxAmount currencyID="EUR">22.50</cbc:TaxAmount>');
  }, 30_000);

  for (const format of ["xrechnung", "peppol"] as const) {
    it(`passes official ${format} reverse-charge rules and emits code before reason`, async () => {
      let draft = exampleDraft();
      draft.taxMode = "reverseCharge";
      draft.buyer = { ...draft.buyer, vatId: "DE987654321" };
      if (format === "peppol") draft = asPeppol(draft);
      const xml = await checkOfficial(draft);
      expect(xml).toContain("<cbc:ID>AE</cbc:ID>");
      expect(xml.indexOf("<cbc:TaxExemptionReasonCode>VATEX-EU-AE</cbc:TaxExemptionReasonCode>")).toBeLessThan(xml.indexOf("<cbc:TaxExemptionReason>"));
      expect(calculateGeneratorTotals(draft).taxTotal).toBe(0);
    }, 60_000);

    it(`passes official ${format} intra-community rules with buyer VAT ID and delivery date`, async () => {
      let draft = exampleDraft();
      draft.taxMode = "intraCommunity";
      draft.deliveryDateMode = "specific";
      draft.deliveryDate = "2026-11-20";
      draft.buyer = { ...draft.buyer, countryCode: "FR", vatId: "FR12345678901" };
      if (format === "peppol") draft = asPeppol(draft);
      const xml = await checkOfficial(draft);
      expect(xml).toContain("<cbc:ID>K</cbc:ID>");
      expect(xml).toContain("<cbc:TaxExemptionReasonCode>VATEX-EU-IC</cbc:TaxExemptionReasonCode>");
      expect(xml).toContain("<cac:Delivery><cbc:ActualDeliveryDate>2026-11-20</cbc:ActualDeliveryDate><cac:DeliveryLocation><cac:Address><cbc:StreetName>Hauptstraße 4</cbc:StreetName>");
      expect(xml).toContain("<cbc:IdentificationCode>FR</cbc:IdentificationCode></cac:Country></cac:Address></cac:DeliveryLocation></cac:Delivery>");
      expect(xml).toContain("<cbc:CompanyID>FR12345678901</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID>");
    }, 60_000);
  }

  it("rejects missing intra-community prerequisites and unsupported domestic-tax exports", () => {
    const draft = exampleDraft();
    draft.taxMode = "intraCommunity";
    draft.buyer = { ...draft.buyer, countryCode: "FR", vatId: "" };
    draft.deliveryDateMode = "specific";
    expect(validateGeneratorDraft(draft).join(" ")).toContain("BR-IC-11");
    expect(validateGeneratorDraft(draft).join(" ")).toContain("BT-48");
    expect(validateGeneratorDraft({ ...draft, taxMode: "standard19" }).join(" ")).toContain("außerhalb Deutschlands");
  });

  describe("delivery / service date (§ 14 Abs. 4 Nr. 6 UStG)", () => {
    it("states the invoice date as BT-72 on domestic invoices by default, without a delivery address", () => {
      const xml = serializeXRechnung(exampleDraft());
      expect(xml).toContain(`<cac:Delivery><cbc:ActualDeliveryDate>${exampleDraft().issueDate}</cbc:ActualDeliveryDate></cac:Delivery>`);
      expect(xml).not.toContain("<cac:DeliveryLocation>");
    });

    it("uses a separately entered service date", () => {
      const draft = { ...exampleDraft(), deliveryDateMode: "specific" as const, deliveryDate: "2026-10-15" };
      expect(serializeXRechnung(draft)).toContain("<cbc:ActualDeliveryDate>2026-10-15</cbc:ActualDeliveryDate>");
    });

    it("requires a valid date when a separate date is chosen", () => {
      const draft = { ...exampleDraft(), deliveryDateMode: "specific" as const, deliveryDate: "" };
      expect(validateGeneratorDraft(draft).join(" ")).toContain("Liefer-/Leistungsdatum (BT-72) fehlt");
    });

    it("does not claim the correction date as performance date on credit notes", () => {
      const draft = { ...exampleDraft(), documentType: "381" as const, precedingInvoiceNumber: "RE-1" };
      expect(serializeXRechnung(draft)).not.toContain("<cac:Delivery>");
    });
  });
});
