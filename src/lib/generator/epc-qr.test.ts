import qrcode from "qrcode-generator";
import { describe, expect, it } from "vitest";
import { buildEpcPayload, contrastOnWhite, darkRuns, qrMatrix } from "./epc-qr";

const base = { name: "Müller GmbH", iban: "DE89 3704 0044 0532 0130 00", amount: 119, reference: "RE-2026-001" };

describe("EPC-QR", () => {
  it("builds the version 002 payload with amount and unstructured reference, no trailing newline", () => {
    const r = buildEpcPayload(base);
    expect(r).toEqual({ ok: true, payload: "BCD\n002\n1\nSCT\n\nMüller GmbH\nDE89370400440532013000\nEUR119.00\n\n\nRE-2026-001" });
  });
  it("rejects non-EEA IBANs, zero amounts and over-long references instead of truncating", () => {
    expect(buildEpcPayload({ ...base, iban: "GB29NWBK60161331926819" }).ok).toBe(false);
    expect(buildEpcPayload({ ...base, iban: "CH9300762011623852957" }).ok).toBe(false);
    expect(buildEpcPayload({ ...base, amount: 0 }).ok).toBe(false);
    expect(buildEpcPayload({ ...base, reference: "x".repeat(141) }).ok).toBe(false);
  });
  it("rejects an EEA IBAN with a broken checksum", () => {
    expect(buildEpcPayload({ ...base, iban: "DE00370400440532013000" }).ok).toBe(false);
  });
  it("does not replace the configured UTF-8 encoder on QR creation", () => {
    const encoder = qrcode.stringToBytes;
    qrMatrix("Müller"); qrMatrix("Schröder");
    expect(qrcode.stringToBytes).toBe(encoder);
    expect(encoder("Müller")).toEqual([...new TextEncoder().encode("Müller")]);
  });
  it("strips line breaks so fields cannot be injected", () => {
    const r = buildEpcPayload({ ...base, reference: "A\nEUR9999.00" });
    expect(r.ok && r.payload.split("\n")).toHaveLength(11);
  });
  it("produces a square matrix whose runs cover exactly the dark modules", () => {
    const m = qrMatrix("BCD\n002\n1\nSCT\n\nMüller GmbH\nDE89370400440532013000\nEUR119.00");
    const dark = m.flat().filter(Boolean).length;
    expect(m.every((row) => row.length === m.length)).toBe(true);
    expect(darkRuns(m).reduce((s, [, , l]) => s + l, 0)).toBe(dark);
  });
  it("measures accent contrast against white", () => {
    expect(contrastOnWhite([0, 0, 0])).toBeCloseTo(21, 0);
    expect(contrastOnWhite([1, 1, 0])).toBeLessThan(3);
  });
});

import jsQR from "jsqr";
describe("EPC-QR round trip", () => {
  it("decodes back to the exact payload including umlauts", () => {
    const r = buildEpcPayload(base);
    if (!r.ok) throw new Error(r.reason);
    const m = qrMatrix(r.payload), s = 4, q = 4, n = (m.length + 2 * q) * s;
    const px = new Uint8ClampedArray(n * n * 4).fill(255);
    m.forEach((row, y) => row.forEach((dark, x) => { if (!dark) return;
      for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) { const i = (((y + q) * s + dy) * n + (x + q) * s + dx) * 4; px[i] = px[i + 1] = px[i + 2] = 0; } }));
    const decoded = jsQR(px, n, n);
    expect(decoded && new TextDecoder().decode(new Uint8Array(decoded.binaryData))).toBe(r.payload);
  });
});
