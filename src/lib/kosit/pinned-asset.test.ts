import { describe, expect, it } from "vitest";
import { EXTENDED_SEF_PIN, assertPinnedAsset } from "./pinned-asset";

const bytes = (text: string) => new TextEncoder().encode(text).buffer as ArrayBuffer;
// SHA-256 of the three bytes "abc" (FIPS 180-2 test vector).
const ABC = { byteLength: 3, sha256: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" };

describe("pinned rule files", () => {
  it("accepts bytes that match size and checksum", async () => {
    await expect(assertPinnedAsset(bytes("abc"), ABC, "Testdatei")).resolves.toBeUndefined();
  });

  it("rejects a file of the same size with different content", async () => {
    await expect(assertPinnedAsset(bytes("abd"), ABC, "Testdatei")).rejects.toThrow(/Prüfsumme/);
  });

  it("rejects a file of a different size", async () => {
    await expect(assertPinnedAsset(bytes("abcd"), ABC, "Testdatei")).rejects.toThrow(/Dateigröße/);
  });

  it("pins the EXTENDED rules to the size recorded in the asset pointer", async () => {
    const pointer = (await import("../../../public/zugferd/2026-11-pinned/extended/rules.sef.json.asset.json")).default as { size: number };
    expect(EXTENDED_SEF_PIN.byteLength).toBe(pointer.size);
    expect(EXTENDED_SEF_PIN.sha256).toMatch(/^[0-9a-f]{64}$/);
  });
});
