import { sha256Hex } from "@/lib/hash";
import {
  extractEmbeddedXml,
  InvoiceExtractionError,
  MAX_XML_BYTES,
  type ExtractionErrorCode,
} from "@/lib/pdf-extractor";

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export interface IngestedFileInfo {
  name: string;
  size: number;
  containerHash: string;
  xmlHash: string;
  isHybridContainer: boolean;
  attachmentName?: string;
}

export interface IngestedInvoiceFile {
  fileInfo: IngestedFileInfo;
  rawXml: string;
}

function exactArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

function decodeXml(bytes: Uint8Array): string {
  if (bytes.byteLength > MAX_XML_BYTES) {
    throw new InvoiceExtractionError("PAYLOAD_TOO_LARGE", "Die XML-Datei ist größer als 15 MB.");
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new InvoiceExtractionError("STREAM_DECODE_FAILED", "Die XML-Datei ist nicht gültig als UTF-8 kodiert.");
  }
}

function findPdfHeaderOffset(bytes: Uint8Array): number {
  const max = Math.min(bytes.length - 5, 1024);
  for (let i = 0; i <= max; i++) {
    if (bytes[i] === 0x25 && bytes[i + 1] === 0x50 && bytes[i + 2] === 0x44 && bytes[i + 3] === 0x46 && bytes[i + 4] === 0x2d) return i;
  }
  return -1;
}

function isXml(bytes: Uint8Array): boolean {
  const prefix = new TextDecoder().decode(bytes.slice(0, 2048));
  return prefix.replace(/^\uFEFF/, "").trimStart().startsWith("<");
}

/** Detects by content, not by the user-controlled filename extension. */
export async function ingestInvoiceBuffer(buffer: ArrayBuffer, fileName: string): Promise<IngestedInvoiceFile> {
  if (buffer.byteLength === 0) {
    throw new InvoiceExtractionError("INVALID_CONTAINER", "Die ausgewählte Datei ist leer.");
  }
  if (buffer.byteLength > MAX_FILE_BYTES) {
    throw new InvoiceExtractionError("FILE_TOO_LARGE", "Die Datei ist größer als 25 MB.");
  }

  const containerBytes = new Uint8Array(buffer);
  const containerHash = await sha256Hex(buffer);
  let xmlBytes: Uint8Array;
  let isHybridContainer = false;
  let attachmentName: string | undefined;

  const pdfOffset = isXml(containerBytes) ? -1 : findPdfHeaderOffset(containerBytes);
  if (isXml(containerBytes)) {
    xmlBytes = containerBytes;
  } else if (pdfOffset >= 0) {
    // Hash stays over the original buffer; pdf-lib gets the view from the header on.
    const extracted = await extractEmbeddedXml(pdfOffset === 0 ? containerBytes : containerBytes.subarray(pdfOffset));
    xmlBytes = extracted.bytes;
    attachmentName = extracted.attachmentName;
    isHybridContainer = true;
  } else {
    throw new InvoiceExtractionError(
      "INVALID_CONTAINER",
      "Dieses Dateiformat wird nicht unterstützt. Wählen Sie eine XML- oder ZUGFeRD-PDF-Datei.",
    );
  }

  const rawXml = decodeXml(xmlBytes);
  const xmlHash = await sha256Hex(exactArrayBuffer(xmlBytes));
  return {
    rawXml,
    fileInfo: {
      name: fileName,
      size: buffer.byteLength,
      containerHash,
      xmlHash,
      isHybridContainer,
      ...(attachmentName === undefined ? {} : { attachmentName }),
    },
  };
}

export async function ingestInvoiceFile(file: File): Promise<IngestedInvoiceFile> {
  if (file.size > MAX_FILE_BYTES) {
    throw new InvoiceExtractionError("FILE_TOO_LARGE", "Die Datei ist größer als 25 MB.");
  }
  let buffer: ArrayBuffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    throw new InvoiceExtractionError("FILE_READ_FAILED", "Die Datei konnte nicht gelesen werden.");
  }
  return ingestInvoiceBuffer(buffer, file.name);
}

export function asExtractionError(error: unknown): { code: ExtractionErrorCode; message: string } {
  if (error instanceof InvoiceExtractionError) return { code: error.code, message: error.message };
  return { code: "INVALID_CONTAINER", message: "Die Datei konnte nicht verarbeitet werden." };
}
