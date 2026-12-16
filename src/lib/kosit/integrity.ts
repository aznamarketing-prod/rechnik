import { sha256Hex } from "@/lib/hash";
import type { KositEngineAdapter, KositManifest } from "./engine";

const utf8 = new TextDecoder("utf-8", { fatal: true });
const sha256Pattern = /^[a-f0-9]{64}$/i;
const invalidManifest = () => new Error("Das lokale Regel-Manifest ist ungültig oder unvollständig.");

async function digestText(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return sha256Hex(buffer);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function validateFiles(files: Record<string, string>): void {
  for (const [filePath, hash] of Object.entries(files)) {
    if (!filePath || filePath.includes("..") || filePath.startsWith("/") || filePath.startsWith("\\") || /^[a-zA-Z]:/.test(filePath) || /^[a-zA-Z]+:\/\//.test(filePath)) {
      throw new Error(`Unzulässiger Dateipfad im Manifest: ${filePath}`);
    }
    if (typeof hash !== "string" || !sha256Pattern.test(hash)) {
      throw new Error(`Ungültiges Prüfsummen-Format für ${filePath}`);
    }
  }
}

export async function loadVerifiedManifest(adapter: KositEngineAdapter, expectedSha256: string): Promise<KositManifest> {
  const source = utf8.decode(await adapter.readBytes("manifest.json"));
  const parsed = JSON.parse(source) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw invalidManifest();
  const candidate = parsed as Partial<KositManifest>;
  if (
    typeof candidate.version !== "string" ||
    typeof candidate.specification !== "string" ||
    typeof candidate.manifestSha256 !== "string" ||
    !sha256Pattern.test(candidate.manifestSha256) ||
    !candidate.schemaFiles ||
    typeof candidate.schemaFiles !== "object" ||
    !isStringArray(candidate.schemaFiles.ubl) ||
    !isStringArray(candidate.schemaFiles.cii) ||
    !Array.isArray(candidate.scenarios) ||
    !candidate.files ||
    typeof candidate.files !== "object" ||
    Array.isArray(candidate.files)
  ) {
    throw invalidManifest();
  }
  validateFiles(candidate.files);
  const manifest = candidate as KositManifest;
  const { manifestSha256, ...unsignedManifest } = manifest;
  const actual = await digestText(JSON.stringify(unsignedManifest));
  if (actual !== manifestSha256 || actual !== expectedSha256) {
    throw new Error("Die Integritätsprüfung des lokalen Regelpakets ist fehlgeschlagen.");
  }
  return manifest;
}

export async function readVerifiedAsset(adapter: KositEngineAdapter, manifest: KositManifest, relativePath: string): Promise<string> {
  if (!Object.prototype.hasOwnProperty.call(manifest.files, relativePath)) {
    throw new Error(`Die Prüfdatei ${relativePath} fehlt im lokalen Manifest.`);
  }
  const expected = manifest.files[relativePath];
  const buffer = await adapter.readBytes(relativePath);
  if (await sha256Hex(buffer) !== expected) {
    throw new Error(`Die Integritätsprüfung der Prüfdatei ${relativePath} ist fehlgeschlagen.`);
  }
  return utf8.decode(buffer);
}
