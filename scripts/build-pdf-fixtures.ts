/**
 * Writes the hybrid-PDF fixtures used for independent conformance checks (veraPDF PDF/A-3b, Mustang).
 * Usage: bun scripts/build-pdf-fixtures.ts [outputDir]. Contains invented data only.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serializeCii } from "../src/lib/generator/cii";
import { createInitialGeneratorDraft, type GeneratorDraft, type GeneratorLine } from "../src/lib/generator/model";
import { buildFacturXPdf, type PdfAAssets } from "../src/lib/generator/pdfa3";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outputDir = process.argv[2] ?? "/tmp/rechnik-pdf-fixtures";
const LOGO_JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA0JCgsKCA0LCgsODg0PEyAVExISEyccHhcgLikxMC4pLSwzOko+MzZGNywtQFdBRkxOUlNSMj5aYVpQYEpRUk//2wBDAQ4ODhMREyYVFSZPNS01T09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT09PT0//wAARCAAkAHgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDCooorzj7EKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigD/2Q==";

const asset = async (name: string) => new Uint8Array(await readFile(path.join(root, "public/pdfa", name)));
const assets: PdfAAssets = { regular: await asset("LiberationSans-Regular.ttf"), bold: await asset("LiberationSans-Bold.ttf"), icc: await asset("sRGB-v2.icc") };

function draft(overrides: Partial<GeneratorDraft>, buyerCountry = "DE"): GeneratorDraft {
  const base = createInitialGeneratorDraft();
  return {
    ...base,
    invoiceNumber: "RE-2026-001", issueDate: "2026-12-01", dueDate: "2026-12-15", iban: "DE89370400440532013000",
    seller: { ...base.seller, name: "Muster GmbH", contactName: "Max Muster", street: "Hauptstr. 1", postalCode: "10115", city: "Berlin", email: "a@example.de", phone: "+49 30 1234", vatId: "DE123456789" },
    buyer: { ...base.buyer, name: "Käufer AG", street: "Weg 2", postalCode: "80331", city: "München", email: "b@example.de", vatId: "ATU12345678", countryCode: buyerCountry },
    ...overrides,
  };
}
const many: GeneratorLine[] = Array.from({ length: 70 }, (_, index) => ({
  id: String(index + 1), description: "Position mit längerem Text ".repeat(6), quantity: 1.5, unitCode: "HUR", unitNetPrice: 12.3456, taxRate: index % 2 ? 7 : 19,
}));

const cases: Record<string, GeneratorDraft> = {
  // 825 × 1405.7078 = 1159708.935: the line net must be 1159708.94 (exact decimal half-up).
  standard_half_cent: draft({ note: "Vielen Dank für Ihren Auftrag – Größe, Maß, Übung.", lines: [
    { id: "1", description: "Beratung", quantity: 825, unitCode: "HUR", unitNetPrice: 1405.7078, taxRate: 19 },
    { id: "2", description: "Buch", quantity: 2, unitCode: "H87", unitNetPrice: 10, taxRate: 7 },
  ] }),
  logo_accent_girocode: draft({ logo: LOGO_JPEG, accentColor: "#0a5c8a", girocode: true, lines: many.slice(0, 3) }),
  multipage: draft({ lines: many, note: "Hinweis ".repeat(200) }),
  correction_381: draft({ documentType: "381", precedingInvoiceNumber: "RE-1", precedingInvoiceDate: "2026-11-01", lines: many.slice(0, 2) }),
  small_business: draft({ taxMode: "smallBusiness", lines: many.slice(0, 2) }),
  reverse_charge: draft({ taxMode: "reverseCharge", lines: many.slice(0, 2) }, "AT"),
};

await mkdir(outputDir, { recursive: true });
for (const [name, value] of Object.entries(cases)) {
  const xml = new TextEncoder().encode(serializeCii(value));
  const pdf = await buildFacturXPdf(value, xml, assets, new Date("2026-12-01T10:00:00Z"));
  await writeFile(path.join(outputDir, `${name}.pdf`), pdf);
  await writeFile(path.join(outputDir, `${name}.xml`), xml);
}
console.log(`Wrote ${Object.keys(cases).length} fixtures to ${outputDir}`);
