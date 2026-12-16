import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import type { JournalInvoiceEntry } from "./journal-db";
import { archiveNames, buildBelegpaket, buildBelegpaketAsync, buildJournalCsv, buildTaxAdvisorReadme, csvTextCell, summarizeMonth } from "./belegpaket";

const hash = "a".repeat(64);
const entry = (patch: Partial<JournalInvoiceEntry> = {}): JournalInvoiceEntry => ({
  id: "zugferd:" + hash, invoiceNumber: "RE-42", issueDate: "2026-11-23", dueDate: "2026-12-07", month: "2026-11",
  format: "zugferd", documentType: "380", buyerName: 'Muster "Nord" GmbH', buyerCountry: "DE", taxMode: "standard19",
  totalNet: 100, totalVat: 19, totalGross: 119, vat19Base: 100, vat19Tax: 19, vat7Base: 0, vat7Tax: 0, vat0Base: 0,
  fileName: "2026-11_RE-42_Muster_ZUGFeRD.pdf", fileBlob: new Uint8Array([1, 2, 3]), sha256: hash,
  createdAt: "2026-11-23T12:00:00.000Z", ...patch,
});

describe("monthly Belegpaket", () => {
  it("formats German CSV amounts and escapes customer names", () => {
    const csv = buildJournalCsv("2026-11", [entry()]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"Muster ""Nord"" GmbH"');
    expect(csv).toContain('"100,00";"100,00";"19,00"');
    expect(csv).toContain('"23.11.2026";"07.12.2026"');
  });

  it("labels new monthly packages as Rechnik", () => {
    expect(buildTaxAdvisorReadme("2026-11", [entry()])).toContain("Rechnik – lokales Belegpaket");
  });

  it("sums mixed invoices and credit notes with rounding", () => {
    const summary = summarizeMonth("2026-11", [entry(), entry({ id: "two", documentType: "381", totalNet: 20.005, totalVat: 3.8, totalGross: 23.805 })]);
    expect(summary).toEqual({ month: "2026-11", count: 2, totalNet: 80, totalVat: 15.2, totalGross: 95.2 });
    expect(buildTaxAdvisorReadme("2026-11", [entry()])).toContain("keine DATEV-Schnittstelle");
  });

  it("nets a full correction (381) against its invoice to exactly zero", () => {
    const entries = [entry(), entry({ id: "korrektur", documentType: "381", invoiceNumber: "RK-1" })];
    expect(summarizeMonth("2026-11", entries)).toEqual({ month: "2026-11", count: 2, totalNet: 0, totalVat: 0, totalGross: 0 });
    const csv = buildJournalCsv("2026-11", entries);
    expect(csv).toContain('"Rechnungskorrektur";"-100,00";"-100,00";"-19,00";"0,00";"0,00";"0,00";"-19,00";"-119,00"');
    expect(buildTaxAdvisorReadme("2026-11", entries)).toContain("Brutto gesamt: 0,00 EUR");
  });

  it("bundles original bytes, CSV and readme into the ZIP", () => {
    const bytes = buildBelegpaket("2026-11", [entry()]);
    const files = unzipSync(bytes);
    expect([...files["Belege/2026-11_RE-42_Muster_ZUGFeRD.pdf"]!]).toEqual([1, 2, 3]);
    expect(strFromU8(files["Rechnungsjournal_2026-11.csv"]!)).toContain("RE-42");
    expect(strFromU8(files["LIESMICH_Steuerberater.txt"]!)).toContain("Beleganzahl: 1");
  });

  it("renames duplicate archive filenames without changing their originals", () => {
    const names = archiveNames([entry(), entry({ id: "other", sha256: "b".repeat(64) })]);
    expect(names.get("zugferd:" + hash)).toBe("2026-11_RE-42_Muster_ZUGFeRD.pdf");
    expect(names.get("other")).toBe("2026-11_RE-42_Muster_ZUGFeRD_2.pdf");
  });

  it("never lets a renamed duplicate overwrite an existing file name", () => {
    const list = [
      entry({ id: "a1", fileName: "a.xml", fileBlob: new Uint8Array([1]) }),
      entry({ id: "a2", fileName: "a.xml", fileBlob: new Uint8Array([2]), invoiceNumber: "RE-43" }),
      entry({ id: "a3", fileName: "a_2.xml", fileBlob: new Uint8Array([3]), invoiceNumber: "RE-44" }),
    ];
    const names = archiveNames(list);
    expect(new Set(names.values()).size).toBe(3);
    const files = unzipSync(buildBelegpaket("2026-11", list));
    const contents = Object.entries(files).filter(([n]) => n.startsWith("Belege/")).map(([, b]) => b[0]).sort();
    expect(contents).toEqual([1, 2, 3]);
    expect([...files["Belege/a_2.xml"]!]).toEqual([3]);
  });

  it("neutralises spreadsheet formulas in text cells but keeps negative amounts numeric", () => {
    for (const evil of ["=HYPERLINK(\"x\")", "+1", "-2+3", "@SUM(A1)", "\tTAB", "\rCR", "  =1"]) {
      expect(csvTextCell(evil).startsWith(`"'`)).toBe(true);
    }
    expect(csvTextCell("Müller GmbH")).toBe('"Müller GmbH"');
    const csv = buildJournalCsv("2026-11", [entry({ documentType: "381", invoiceNumber: "=cmd", buyerName: "@evil" })]);
    expect(csv).toContain(`"'=cmd"`);
    expect(csv).toContain(`"'@evil"`);
    expect(csv).toContain('"-100,00"');
    expect(csv).not.toContain(`"'-100,00"`);
  });

  it("builds the same archive contents asynchronously", async () => {
    const list = [entry(), entry({ id: "b", invoiceNumber: "RE-43", fileName: "b.xml", fileBlob: new Uint8Array([9, 8]) })];
    const asyncFiles = unzipSync(await buildBelegpaketAsync("2026-11", list));
    const syncFiles = unzipSync(buildBelegpaket("2026-11", list));
    expect(Object.keys(asyncFiles).sort()).toEqual(Object.keys(syncFiles).sort());
    for (const name of Object.keys(syncFiles)) expect([...asyncFiles[name]!]).toEqual([...syncFiles[name]!]);
    await expect(buildBelegpaketAsync("2026-12", list)).rejects.toThrow("keine Belege");
  });
});
