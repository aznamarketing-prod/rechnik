import qrcode from "qrcode-generator";
import { checkIban } from "@/lib/iban/iban";

// Configure the library once; QR generation itself does not mutate the encoder.
qrcode.stringToBytes = (value: string) => [...new TextEncoder().encode(value)];

/** EEA countries in the SEPA scheme where the BIC is optional (EPC069-12, version 002). */
const EEA = new Set(["AT","BE","BG","CY","CZ","DE","DK","EE","ES","FI","FR","GR","HR","HU","IE","IS","IT","LI","LT","LU","LV","MT","NL","NO","PL","PT","RO","SE","SI","SK"]);
const clean = (s: string) => s.replace(/[\u0000-\u001F\u007F]+/g, " ").replace(/\s+/g, " ").trim();

export type EpcResult = { ok: true; payload: string } | { ok: false; reason: string };

/** EPC069-12 v3.1 SCT payload (format 002, UTF-8). Fails closed instead of truncating. */
export function buildEpcPayload(p: { name: string; iban: string; amount: number; reference: string }): EpcResult {
  const name = clean(p.name), reference = clean(p.reference), iban = p.iban.replace(/\s+/g, "").toUpperCase();
  if (!name) return { ok: false, reason: "Empfängername fehlt." };
  if ([...name].length > 70) return { ok: false, reason: "Empfängername ist länger als 70 Zeichen." };
  if ([...reference].length > 140) return { ok: false, reason: "Verwendungszweck ist länger als 140 Zeichen." };
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban) || !EEA.has(iban.slice(0, 2))) return { ok: false, reason: "GiroCode nur mit IBAN aus dem SEPA-/EWR-Raum." };
  if (!checkIban(iban).valid) return { ok: false, reason: "Die IBAN ist formal ungültig (Länge, Aufbau oder Prüfziffer)." };
  if (!Number.isFinite(p.amount) || p.amount < 0.01 || p.amount > 999999999.99) return { ok: false, reason: "Betrag liegt außerhalb von 0,01–999.999.999,99 EUR." };
  const lines = ["BCD", "002", "1", "SCT", "", name, iban, `EUR${p.amount.toFixed(2)}`, "", "", reference];
  while (lines.length && lines[lines.length - 1] === "") lines.pop();
  const payload = lines.join("\n");
  if (new TextEncoder().encode(payload).length > 331) return { ok: false, reason: "GiroCode-Daten überschreiten 331 Byte." };
  return { ok: true, payload };
}

/** QR matrix (error correction M, UTF-8 byte mode). */
export function qrMatrix(payload: string): boolean[][] {
  const q = qrcode(0, "M");
  q.addData(payload, "Byte");
  q.make();
  const n = q.getModuleCount();
  return Array.from({ length: n }, (_, r) => Array.from({ length: n }, (_, c) => q.isDark(r, c)));
}

/** Horizontal runs of dark modules: [row, startCol, length]. Merged runs avoid hairline seams in viewers. */
export function darkRuns(m: boolean[][]): Array<[number, number, number]> {
  const runs: Array<[number, number, number]> = [];
  m.forEach((row, r) => {
    let start = -1;
    row.forEach((dark, c) => {
      if (dark && start < 0) start = c;
      if (!dark && start >= 0) { runs.push([r, start, c - start]); start = -1; }
    });
    if (start >= 0) runs.push([r, start, row.length - start]);
  });
  return runs;
}

/** #RRGGBB → [r,g,b] in 0..1, or null. */
export function parseHex(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m?.[1]) return null;
  const v = parseInt(m[1], 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

/** WCAG relative luminance contrast vs. white; accents below 3:1 would vanish on paper. */
export function contrastOnWhite(rgb: [number, number, number]): number {
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  const L = 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
  return 1.05 / (L + 0.05);
}
