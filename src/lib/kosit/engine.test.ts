import { readFile } from "node:fs/promises";
import path from "node:path";
import SaxonJS from "saxon-js";
import { memoryPages, validateXML } from "xmllint-wasm";
import { describe, expect, it } from "vitest";
import { parseSchematronFindings, runKositWithAdapter, type KositEngineAdapter } from "./engine";

const base = path.resolve("public/kosit/v2026-08-31");
const xrechnungId = "urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0";
const adapter: KositEngineAdapter = {
  readBytes: async (relativePath) => {
    const bytes = await readFile(path.join(base, relativePath));
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  },
  readText: (relativePath) => readFile(path.join(base, relativePath), "utf8"),
  validateSchema: ({ xml, schema, preload }) => validateXML({
    xml: { fileName: "invoice.xml", contents: xml },
    schema,
    preload,
    maxMemoryPages: memoryPages.GiB,
  }),
  transform: async (stylesheetInternal, sourceText) => {
    const output = await SaxonJS.transform({ stylesheetInternal, sourceText, destination: "serialized" }, "async");
    return output.principalResult;
  },
};

async function fixture(name: "ubl001.xml" | "cii001.xml"): Promise<string> {
  const xml = await readFile(path.resolve("src/lib/kosit/fixtures", name), "utf8");
  return xml.replaceAll("@xrechnung.spec.id@", xrechnungId);
}

describe("official KoSIT validation", () => {
  it("accepts the official positive UBL invoice", async () => {
    const result = await runKositWithAdapter(await fixture("ubl001.xml"), adapter);
    expect(result.status).toBe("completed");
    expect(result.scenarioName).toBe("EN16931 XRechnung (UBL Invoice)");
    expect(result.findings.filter((finding) => finding.severity === "error")).toEqual([]);
    expect(result.accepted).toBe(true);
  }, 30_000);

  it("accepts the official CII processing sample after correcting its current rule violations", async () => {
    const xml = (await fixture("cii001.xml"))
      .replace("<ram:ApplicableHeaderTradeAgreement>\n      <ram:SellerTradeParty>", "<ram:ApplicableHeaderTradeAgreement>\n      <ram:BuyerReference>04011000-12345-67</ram:BuyerReference>\n      <ram:SellerTradeParty>")
      .replace("</ram:SpecifiedLegalOrganization>\n        <ram:PostalTradeAddress>", "</ram:SpecifiedLegalOrganization>\n        <ram:DefinedTradeContact><ram:PersonName>Max Mustermann</ram:PersonName><ram:TelephoneUniversalCommunication><ram:CompleteNumber>+49 30 123456</ram:CompleteNumber></ram:TelephoneUniversalCommunication><ram:EmailURIUniversalCommunication><ram:URIID>max@example.com</ram:URIID></ram:EmailURIUniversalCommunication></ram:DefinedTradeContact>\n        <ram:PostalTradeAddress>")
      .replace("<ram:BasisAmount>46.57</ram:BasisAmount>", "<ram:BasisAmount>46.37</ram:BasisAmount>");
    const result = await runKositWithAdapter(xml, adapter);
    expect(result.status).toBe("completed");
    expect(result.scenarioName).toBe("EN16931 XRechnung (CII)");
    expect(result.findings.filter((finding) => finding.severity === "error")).toEqual([]);
    expect(result.accepted).toBe(true);
  }, 30_000);

  it("accepts an official XRechnung UBL credit note scenario", async () => {
    const xml = (await fixture("ubl001.xml"))
      .replace("<Invoice\n", "<CreditNote\n")
      .replace("</Invoice>", "</CreditNote>")
      .replace('xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"', 'xmlns="urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2"')
      .replace(/\n\s*<cbc:DueDate>[^<]+<\/cbc:DueDate>/, "")
      .replace("<cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>", "<cbc:CreditNoteTypeCode>381</cbc:CreditNoteTypeCode>")
      .replaceAll("<cac:InvoiceLine>", "<cac:CreditNoteLine>")
      .replaceAll("</cac:InvoiceLine>", "</cac:CreditNoteLine>")
      .replaceAll("<cbc:InvoicedQuantity", "<cbc:CreditedQuantity")
      .replaceAll("</cbc:InvoicedQuantity>", "</cbc:CreditedQuantity>");
    const result = await runKositWithAdapter(xml, adapter);
    expect(result.scenarioName).toBe("EN16931 XRechnung (UBL CreditNote)");
    expect(result.findings.filter((finding) => finding.severity === "error")).toEqual([]);
    expect(result.accepted).toBe(true);
  }, 30_000);

  it("rejects a changed amount due with BR-CO-16", async () => {
    const xml = (await fixture("ubl001.xml")).replace(/(<cbc:PayableAmount[^>]*>)([-\d.]+)(<\/cbc:PayableAmount>)/, (_, start: string, amount: string, end: string) => `${start}${(Number(amount) + 1).toFixed(2)}${end}`);
    const result = await runKositWithAdapter(xml, adapter);
    expect(result.accepted).toBe(false);
    expect(result.findings.some((finding) => finding.ruleId === "BR-CO-16" && finding.severity === "error")).toBe(true);
  }, 30_000);

  it("reports an XSD error when a required invoice number is absent", async () => {
    const xml = (await fixture("ubl001.xml")).replace(/\n\s*<cbc:ID>[^<]+<\/cbc:ID>/, "");
    const result = await runKositWithAdapter(xml, adapter);
    expect(result.accepted).toBe(false);
    expect(result.findings.some((finding) => finding.stage === "schema" && finding.ruleId === "XSD")).toBe(true);
    expect(result.findings.some((finding) => finding.ruleId === "BR-02" && finding.severity === "error")).toBe(true);
  }, 30_000);

  it("reports an XSD error when a CII invoice number is absent", async () => {
    const xml = (await fixture("cii001.xml")).replace(/(<rsm:ExchangedDocument>\s*)<ram:ID>[^<]+<\/ram:ID>/, "$1");
    const result = await runKositWithAdapter(xml, adapter);
    expect(result.accepted).toBe(false);
    expect(result.findings.some((finding) => finding.stage === "schema" && finding.ruleId === "XSD")).toBe(true);
  }, 30_000);

  it("rejects an invalid invoice currency with BR-CL-04", async () => {
    const xml = (await fixture("ubl001.xml")).replace("<cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>", "<cbc:DocumentCurrencyCode>QQQ</cbc:DocumentCurrencyCode>");
    const result = await runKositWithAdapter(xml, adapter);
    expect(result.accepted).toBe(false);
    expect(result.findings.some((finding) => finding.ruleId === "BR-CL-04" && finding.severity === "error")).toBe(true);
  }, 30_000);

  it("rejects a tampered schema before executing the validator", async () => {
    const tampered: KositEngineAdapter = {
      ...adapter,
      readBytes: async (relativePath) => {
        const bytes = await adapter.readBytes(relativePath);
        if (!relativePath.endsWith("maindoc/UBL-Invoice-2.1.xsd")) return bytes;
        const contents = new TextDecoder().decode(bytes).replace("<xsd:schema", "<xsd:schema data-tampered=\"true\"");
        return new TextEncoder().encode(contents).buffer as ArrayBuffer;
      },
    };
    await expect(runKositWithAdapter(await fixture("ubl001.xml"), tampered)).rejects.toThrow("Integritätsprüfung");
  });

  it("returns no scenario for a ZUGFeRD BASIC identifier", async () => {
    const xml = (await fixture("ubl001.xml")).replace(xrechnungId, "urn:cen.eu:en16931:2017#compliant#urn:factur-x.eu:1p0:basic");
    const result = await runKositWithAdapter(xml, adapter);
    expect(result.status).toBe("no_scenario");
    expect(result.accepted).toBeNull();
    expect(result.findings).toEqual([]);
  });

  it("applies the KoSIT BR-CL-21 warning override", () => {
    const findings = parseSchematronFindings(`<svrl:schematron-output xmlns:svrl="http://purl.oclc.org/dsdl/svrl"><svrl:failed-assert id="BR-CL-21" flag="fatal" location="/Invoice"><svrl:text>Unknown identifier</svrl:text></svrl:failed-assert></svrl:schematron-output>`, "en16931", { "BR-CL-21": "warning" });
    expect(findings[0]).toMatchObject({ ruleId: "BR-CL-21", severity: "warning", location: "/Invoice" });
  });

  it("fails closed when the rule engine returns HTML instead of SVRL", () => {
    expect(() => parseSchematronFindings("<html><body>Error</body></html>", "en16931", {})).toThrow("SVRL");
    expect(() => parseSchematronFindings('<schematron-output xmlns="urn:wrong"/>', "en16931", {})).toThrow("SVRL");
  });
});
