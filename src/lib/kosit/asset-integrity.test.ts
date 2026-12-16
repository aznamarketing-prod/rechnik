import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { KOSIT_MANIFEST_SHA256, ZUGFERD_MANIFEST_SHA256 } from "./pinned";

const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

describe("pinned validation asset integrity", () => {
  for (const [base, expected] of [["public/kosit/v2026-08-31", KOSIT_MANIFEST_SHA256], ["public/zugferd/2026-11-pinned", ZUGFERD_MANIFEST_SHA256]] as const) {
    it(`matches the reviewed manifest and local asset hashes in ${base}`, async () => {
      const manifest = JSON.parse(await readFile(path.join(base, "manifest.json"), "utf8")) as { manifestSha256: string; files: Record<string, string> };
      const { manifestSha256, ...unsigned } = manifest;
      expect(sha256(JSON.stringify(unsigned))).toBe(manifestSha256);
      expect(manifestSha256).toBe(expected);
      for (const [relativePath, hash] of Object.entries(manifest.files)) {
        if (relativePath === "extended/rules.sef.json") {
          const pointer = JSON.parse(await readFile(path.join(base, `${relativePath}.asset.json`), "utf8")) as { asset_id: string; url: string };
          expect(pointer.asset_id).toMatch(/^[a-f0-9-]{36}$/);
          expect(pointer.url).toContain(pointer.asset_id);
          continue;
        }
        expect(sha256(await readFile(path.join(base, relativePath), "utf8")), relativePath).toBe(hash);
      }
    }, 30_000);
  }
});
