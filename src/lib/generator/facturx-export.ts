import { extractEmbeddedXml } from "@/lib/pdf-extractor";
import { sha256Hex } from "@/lib/hash";
import { buildFacturXPdf, FACTURX_FILENAME, type PdfAAssets } from "./pdfa3";
import { snapshotGeneratorDraft } from "./export";
import { serializeCii } from "./cii";
import type { GeneratorDraft } from "./model";

let assetsPromise: Promise<PdfAAssets> | null = null;
/** Loads the public, invoice-independent PDF/A assets once from this origin. */
export function loadPdfAAssets(): Promise<PdfAAssets> {
  const get = async (path: string) => {
    const response = await fetch(path);
    if (!response.ok) throw new Error(`PDF-Baustein ${path} konnte nicht geladen werden.`);
    return new Uint8Array(await response.arrayBuffer());
  };
  assetsPromise ??= Promise.all([get("/pdfa/LiberationSans-Regular.ttf"), get("/pdfa/LiberationSans-Bold.ttf"), get("/pdfa/sRGB-v2.icc")])
    .then(([regular, bold, icc]) => ({ regular, bold, icc }))
    .catch((error) => { assetsPromise = null; throw error; });
  return assetsPromise;
}

const hex = (bytes: Uint8Array) => sha256Hex(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);

/** Builds the hybrid PDF and proves by re-extraction that it carries exactly the checked XML bytes. */
export async function buildVerifiedFacturX(draft: GeneratorDraft, xmlBytes: Uint8Array, expectedSha256: string, assets: PdfAAssets): Promise<Uint8Array> {
  // Capture both inputs before asynchronous hashing; even direct callers cannot mutate them mid-build.
  const snapshot = snapshotGeneratorDraft(draft);
  const bytes = Uint8Array.from(xmlBytes);
  if (snapshot.format !== "zugferd") throw new Error("Für dieses Format ist kein ZUGFeRD-PDF vorgesehen.");
  const serializedBytes = new TextEncoder().encode(serializeCii(snapshot));
  if (await hex(serializedBytes) !== expectedSha256) throw new Error("Die PDF-Angaben stimmen nicht mit der geprüften XML-Datei überein.");
  if (await hex(bytes) !== expectedSha256) throw new Error("Die geprüfte XML-Datei hat sich verändert.");
  const pdf = await buildFacturXPdf(snapshot, bytes, assets);
  const extracted = await extractEmbeddedXml(pdf);
  if (extracted.attachmentName !== FACTURX_FILENAME || await hex(extracted.bytes) !== expectedSha256) throw new Error("Die eingebettete Rechnungsdatei stimmt nicht mit der geprüften Datei überein.");
  return pdf;
}
