import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import type { KositEngineAdapter } from "./engine";
import { loadVerifiedManifest, readVerifiedAsset } from "./integrity";

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

function adapterWithManifest(manifest: unknown): KositEngineAdapter {
  return {
    readBytes: async () => new TextEncoder().encode(JSON.stringify(manifest)).buffer as ArrayBuffer,
    readText: async () => JSON.stringify(manifest),
    validateSchema: async () => { throw new Error("not used"); },
    transform: async () => { throw new Error("not used"); },
  };
}

const unsignedManifest = {
  version: "test",
  specification: "test",
  schemaFiles: { ubl: [], cii: [] },
  scenarios: [],
  files: {},
};
const validManifest = { ...unsignedManifest, manifestSha256: sha256(JSON.stringify(unsignedManifest)) };

describe("validator manifest verification", () => {
  it("accepts a structurally valid manifest with the expected digest", async () => {
    await expect(loadVerifiedManifest(adapterWithManifest(validManifest), validManifest.manifestSha256)).resolves.toEqual(validManifest);
  });

  it("rejects a valid self-hash that does not match the reviewed pin", async () => {
    await expect(loadVerifiedManifest(adapterWithManifest(validManifest), "0".repeat(64))).rejects.toThrow("Integritätsprüfung");
  });

  it("rejects malformed manifests before reading their self-declared hash", async () => {
    await expect(loadVerifiedManifest(adapterWithManifest({ manifestSha256: "abc", files: [] }), "abc")).rejects.toThrow("ungültig oder unvollständig");
    await expect(loadVerifiedManifest(adapterWithManifest(null), "abc")).rejects.toThrow("ungültig oder unvollständig");
  });

  it.each(["../outside.xsd", "/absolute.xsd", "\\\\server\\rules.json", "C:\\rules.json", "https://example.com/rules.json"])(
    "rejects the unsafe manifest path %s even with a valid self-hash",
    async (filePath) => {
      const unsigned = { ...unsignedManifest, files: { [filePath]: "a".repeat(64) } };
      const manifest = { ...unsigned, manifestSha256: sha256(JSON.stringify(unsigned)) };
      await expect(loadVerifiedManifest(adapterWithManifest(manifest), manifest.manifestSha256)).rejects.toThrow("Unzulässiger Dateipfad");
    },
  );

  it("rejects malformed file hashes before asset loading", async () => {
    const unsigned = { ...unsignedManifest, files: { "rules.json": "not-a-sha256" } };
    const manifest = { ...unsigned, manifestSha256: sha256(JSON.stringify(unsigned)) };
    await expect(loadVerifiedManifest(adapterWithManifest(manifest), manifest.manifestSha256)).rejects.toThrow("Prüfsummen-Format");
  });

  it("uses own manifest entries only and decodes verified bytes as fatal UTF-8", async () => {
    const fileHash = createHash("sha256").update(new Uint8Array([0xc3, 0x28])).digest("hex");
    const manifest = { ...validManifest, files: { "rules.json": fileHash } };
    const adapter: KositEngineAdapter = {
      ...adapterWithManifest(manifest),
      readBytes: async () => new Uint8Array([0xc3, 0x28]).buffer as ArrayBuffer,
    };
    await expect(readVerifiedAsset(adapter, manifest, "toString")).rejects.toThrow("fehlt im lokalen Manifest");
    await expect(readVerifiedAsset(adapter, manifest, "rules.json")).rejects.toThrow();
  });
});
