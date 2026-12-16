import { describe, expect, it } from "vitest";
import { buildSafeErrorReport, scrubMessage } from "./lovable-error-reporting";

const CANARIES = ["DE89370400440532013000", "DE89 3704 0044 0532 0130 00", "Kunde Mustermann GmbH", "123.45", "rechnung@example.com", "PayableAmount"];
const leaky = () => {
  const error = new Error(`Ungültige Daten für "Kunde Mustermann GmbH": <cbc:PayableAmount>123.45</cbc:PayableAmount> IBAN DE89370400440532013000 / DE89 3704 0044 0532 0130 00, Kontakt rechnung@example.com`);
  (error as Error & { code: string }).code = "XML_MALFORMED";
  return error;
};
const serialized = (value: unknown) => JSON.stringify(value);

describe("error telemetry scrubber", () => {
  it("production reports carry only the error class and app code", () => {
    const report = buildSafeErrorReport(leaky(), { dev: false });
    expect(report).toEqual({ name: "Error", message: "Error · XML_MALFORMED" });
    for (const canary of CANARIES) expect(serialized(report)).not.toContain(canary);
  });

  it("production reports never include free text from an unquoted message", () => {
    const report = buildSafeErrorReport(new Error("Käufer Kunde Mustermann GmbH unbekannt"), { dev: false });
    expect(serialized(report)).not.toContain("Mustermann");
  });

  it("development reports strip XML, IBANs, e-mails, amounts and quoted values", () => {
    const report = buildSafeErrorReport(leaky(), { dev: true });
    for (const canary of CANARIES) expect(serialized(report)).not.toContain(canary);
    expect(report.stack ?? "").not.toContain("Ungültige Daten");
  });

  it("keeps HTTP status but drops response URLs", () => {
    const report = buildSafeErrorReport(new Response(null, { status: 503 }), { dev: false });
    expect(report.message).toBe("Response · HTTP 503");
  });

  it("scrubs euro amounts and long numbers", () => {
    expect(scrubMessage("Summe 1.234,56 € bei Steuernummer 12/345/67890")).toBe("Summe [betrag] bei Steuernummer [zahl]");
  });
});
