import {
  decodePDFRawStream,
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFRawStream,
  PDFStream,
  PDFString,
} from "pdf-lib";

import { InvoiceExtractionError } from "@/lib/processing-errors";
export { InvoiceExtractionError, type ExtractionErrorCode } from "@/lib/processing-errors";

export const MAX_XML_BYTES = 15 * 1024 * 1024;
export const MAX_NAME_TREE_NODES = 512;
export const MAX_PDF_OBJECT_DEPTH = 32;
export const STANDARD_ATTACHMENT_REGEX = /^(?:factur-x|zugferd(?:-invoice|_invoice)?|xrechnung(?:-ubl|-cii)?)\.xml$/i;
export const MAX_PAGES_TO_INSPECT = 20;
export function isStandardAttachmentName(fileName: string): boolean {
  const baseName = fileName.split(/[/\\]/).pop()?.trim() ?? fileName.trim();
  return STANDARD_ATTACHMENT_REGEX.test(baseName);
}

export interface EmbeddedXmlPayload {
  bytes: Uint8Array;
  attachmentName: string;
}

interface FileSpecCandidate {
  spec: PDFDict;
  treeName?: string;
}

function fileSpecName(candidate: FileSpecCandidate): string {
  const { spec, treeName } = candidate;
  const unicodeName = spec.lookupMaybe(PDFName.of("UF"), PDFString, PDFHexString);
  const fallbackName = spec.lookupMaybe(PDFName.of("F"), PDFString, PDFHexString);
  return unicodeName?.decodeText() ?? fallbackName?.decodeText() ?? treeName ?? "Unbenannter Anhang";
}

function collectNameTreeSpecs(root: PDFDict): FileSpecCandidate[] {
  const results: FileSpecCandidate[] = [];
  const visited = new Set<PDFDict>();

  const visit = (node: PDFDict, depth = 0) => {
    if (visited.has(node)) return;
    if (visited.size >= MAX_NAME_TREE_NODES || depth > MAX_PDF_OBJECT_DEPTH) {
      throw new InvoiceExtractionError("PDF_TRAVERSAL_LIMIT", "Der PDF-Anhangsindex überschreitet die sicheren Tiefe- oder Knotengrenzen.");
    }
    visited.add(node);

    const names = node.lookupMaybe(PDFName.of("Names"), PDFArray);
    if (names) {
      for (let index = 0; index + 1 < names.size(); index += 2) {
        const spec = names.lookupMaybe(index + 1, PDFDict);
        if (!spec) continue;
        const key = names.lookupMaybe(index, PDFString, PDFHexString);
        const treeName = key?.decodeText();
        results.push(treeName === undefined ? { spec } : { spec, treeName });
      }
    }

    const kids = node.lookupMaybe(PDFName.of("Kids"), PDFArray);
    if (kids) {
      for (let index = 0; index < kids.size(); index += 1) {
        const child = kids.lookupMaybe(index, PDFDict);
        if (child) visit(child, depth + 1);
      }
    }
  };

  visit(root);
  return results;
}

function collectFileSpecs(document: PDFDocument): FileSpecCandidate[] {
  const candidates: FileSpecCandidate[] = [];
  const namesDict = document.catalog.lookupMaybe(PDFName.of("Names"), PDFDict);
  const embeddedFiles = namesDict?.lookupMaybe(PDFName.of("EmbeddedFiles"), PDFDict);
  if (embeddedFiles) candidates.push(...collectNameTreeSpecs(embeddedFiles));

  const associatedFiles = document.catalog.lookupMaybe(PDFName.of("AF"), PDFArray);
  if (associatedFiles) {
    for (let index = 0; index < associatedFiles.size(); index += 1) {
      const spec = associatedFiles.lookupMaybe(index, PDFDict);
      if (spec) candidates.push({ spec });
    }
  }

  const pages = document.getPages();
  for (let p = 0; p < Math.min(pages.length, MAX_PAGES_TO_INSPECT); p += 1) {
    const pageAf = pages[p]?.node.lookupMaybe(PDFName.of("AF"), PDFArray);
    if (!pageAf) continue;
    for (let index = 0; index < pageAf.size(); index += 1) {
      const spec = pageAf.lookupMaybe(index, PDFDict);
      if (spec) candidates.push({ spec });
    }
  }

  const seen = new Set<PDFDict>();
  return candidates.filter(({ spec }) => {
    if (seen.has(spec)) return false;
    seen.add(spec);
    return true;
  });
}

function readFileSpec(spec: PDFDict): Uint8Array {
  try {
    const embeddedFile = spec.lookupMaybe(PDFName.of("EF"), PDFDict);
    const stream =
      embeddedFile?.lookupMaybe(PDFName.of("UF"), PDFStream) ??
      embeddedFile?.lookupMaybe(PDFName.of("F"), PDFStream);
    if (!(stream instanceof PDFRawStream)) {
      throw new Error("Missing embedded file stream");
    }
    return new Uint8Array(decodePDFRawStream(stream).decode());
  } catch (error) {
    if (error instanceof InvoiceExtractionError) throw error;
    throw new InvoiceExtractionError(
      "STREAM_DECODE_FAILED",
      "Ein XML-Anhang konnte nicht fehlerfrei dekodiert werden.",
    );
  }
}

function looksLikeXml(bytes: Uint8Array): boolean {
  const prefix = new TextDecoder().decode(bytes.slice(0, 2048));
  const normalized = prefix.replace(/^\uFEFF/, "").trimStart();
  return normalized.startsWith("<?xml") || /^<(?:\w+:)?(?:CrossIndustryInvoice|Invoice|CreditNote)\b/.test(normalized);
}

function assertPayloadSize(bytes: Uint8Array) {
  if (bytes.byteLength > MAX_XML_BYTES) {
    throw new InvoiceExtractionError(
      "PAYLOAD_TOO_LARGE",
      "Das eingebettete XML ist größer als 15 MB und wird aus Sicherheitsgründen nicht verarbeitet.",
    );
  }
}

/** Extracts one unambiguous XML payload from PDF name-tree and associated-file entries. */
export async function extractEmbeddedXml(pdfBytes: Uint8Array): Promise<EmbeddedXmlPayload> {
  let document: PDFDocument;
  try {
    document = await PDFDocument.load(pdfBytes, { ignoreEncryption: true, updateMetadata: false });
  } catch {
    throw new InvoiceExtractionError("INVALID_CONTAINER", "Die PDF-Datei ist beschädigt oder kein gültiges PDF.");
  }

  if (document.isEncrypted) {
    throw new InvoiceExtractionError(
      "UNSUPPORTED_DOCUMENT_TYPE",
      "Passwortgeschützte PDFs werden nicht unterstützt. Entfernen Sie den Schutz und versuchen Sie es erneut.",
    );
  }

  let candidates: FileSpecCandidate[];
  try {
    candidates = collectFileSpecs(document);
  } catch (error) {
    if (error instanceof InvoiceExtractionError) throw error;
    throw new InvoiceExtractionError("INVALID_CONTAINER", "Die PDF-Datei ist beschädigt oder ihr Anhangsindex ist nicht lesbar.");
  }

  const payloads: EmbeddedXmlPayload[] = [];
  for (const candidate of candidates) {
    const attachmentName = fileSpecName(candidate);
    const namedXml = /\.xml$/i.test(attachmentName) || isStandardAttachmentName(attachmentName);
    let bytes: Uint8Array;
    try {
      bytes = readFileSpec(candidate.spec);
    } catch (error) {
      if (namedXml) throw error;
      continue;
    }

    if (bytes.byteLength > MAX_XML_BYTES) {
      if (namedXml) assertPayloadSize(bytes);
      continue;
    }
    if (!namedXml && !looksLikeXml(bytes)) continue;

    try {
      new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      if (namedXml) {
        throw new InvoiceExtractionError(
          "STREAM_DECODE_FAILED",
          `Der Anhang „${attachmentName}“ ist kein gültiges UTF-8-XML. Andere Zeichenkodierungen (z. B. ISO-8859-1 oder UTF-16) werden derzeit nicht unterstützt.`,
        );
      }
      continue;
    }
    payloads.push({ bytes, attachmentName });
  }

  if (payloads.length === 0) {
    throw new InvoiceExtractionError("NO_EMBEDDED_XML", "In dieser PDF-Datei wurde kein XML-Rechnungsanhang gefunden.");
  }
  const firstPayload = payloads[0];
  if (payloads.length === 1 && firstPayload) return firstPayload;

  const standardPayloads = payloads.filter(({ attachmentName }) => isStandardAttachmentName(attachmentName));
  const standardPayload = standardPayloads[0];
  if (standardPayloads.length === 1 && standardPayload) return standardPayload;

  throw new InvoiceExtractionError(
    "AMBIGUOUS_ATTACHMENTS",
    "Die PDF-Datei enthält mehrere mögliche XML-Rechnungen. Eine automatische Auswahl wäre nicht eindeutig.",
  );
}
