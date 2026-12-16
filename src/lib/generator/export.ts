import { sha256Hex } from "@/lib/hash";
import type { GeneratorDraft } from "./model";
import type { KositResult } from "@/types/invoice";

export interface ValidatedExport {
  draftSnapshot: GeneratorDraft;
  revision: number;
  xml: string;
  xmlBytes: Uint8Array;
  xmlSha256: string;
  result: KositResult;
}

/** Clone before any await, recursively freeze all parties, endpoints, and lines. */
export function snapshotGeneratorDraft(draft: GeneratorDraft): GeneratorDraft {
  const snapshot = structuredClone(draft);
  const freeze = (value: unknown): void => {
    if (!value || typeof value !== "object") return;
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  };
  freeze(snapshot);
  return snapshot;
}

export interface LiveGeneratorState {
  xml: string;
  revision: number;
}

export async function hashXml(xml: string): Promise<string> {
  const bytes = new TextEncoder().encode(xml);
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  return sha256Hex(buffer);
}

export function isExportCurrent(validated: ValidatedExport | null, currentXml: string, currentRevision: number): boolean {
  if (!validated || validated.result.status !== "completed" || validated.result.accepted !== true) return false;
  if (validated.revision !== currentRevision) return false;
  return validated.xml === currentXml;
}

export async function downloadValidatedExport(
  validated: ValidatedExport,
  invoiceNumber: string,
  getLiveState: () => LiveGeneratorState,
  fileName?: string,
): Promise<boolean> {
  const initialLive = getLiveState();
  if (!isExportCurrent(validated, initialLive.xml, initialLive.revision)) return false;

  const buffer = validated.xmlBytes.buffer.slice(
    validated.xmlBytes.byteOffset,
    validated.xmlBytes.byteOffset + validated.xmlBytes.byteLength,
  ) as ArrayBuffer;
  if (await sha256Hex(buffer) !== validated.xmlSha256) return false;

  // Hashing is asynchronous: never export if the live draft changed meanwhile.
  const currentLive = getLiveState();
  if (!isExportCurrent(validated, currentLive.xml, currentLive.revision)) return false;

  const blob = new Blob([buffer], { type: "application/xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const safeNumber = invoiceNumber.replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "") || "rechnung";
  anchor.href = url;
  anchor.download = fileName ?? `xrechnung-${safeNumber}.xml`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
