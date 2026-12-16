import { InvoiceExtractionError, XmlParseError } from "@/lib/processing-errors";
import type { ProcessingError, ProcessingErrorCode } from "@/types/invoice";

const codes = new Set<ProcessingErrorCode>([
  "INGESTION_FAILED",
  "INVALID_CONTAINER",
  "FILE_TOO_LARGE",
  "FILE_READ_FAILED",
  "STREAM_DECODE_FAILED",
  "PAYLOAD_TOO_LARGE",
  "NO_EMBEDDED_XML",
  "AMBIGUOUS_ATTACHMENTS",
  "PDF_TRAVERSAL_LIMIT",
  "XML_SYNTAX_ERROR",
  "UNSUPPORTED_DOCUMENT_TYPE",
  "UNSUPPORTED_PROFILE",
  "RESOURCE_LIMIT_EXCEEDED",
  "OPERATION_CANCELLED",
  "INTERNAL_ENGINE_ERROR",
  "XML_DTD_REJECTED",
]);

export function isProcessingErrorCode(value: unknown): value is ProcessingErrorCode {
  return typeof value === "string" && codes.has(value as ProcessingErrorCode);
}

/** Normalizes every worker, parser and extraction failure into one UI-safe error shape. */
export function toProcessingError(error: unknown): ProcessingError {
  if (error instanceof XmlParseError) {
    return {
      code: error.code === "XML_MALFORMED" ? "XML_SYNTAX_ERROR" : error.code === "XML_DTD_REJECTED" ? "XML_DTD_REJECTED" : "UNSUPPORTED_DOCUMENT_TYPE",
      message: error.message,
    };
  }
  if (error instanceof InvoiceExtractionError) return { code: error.code, message: error.message };
  if (typeof error === "object" && error !== null && "code" in error && "message" in error) {
    const code = (error as { code: unknown }).code;
    const message = (error as { message: unknown }).message;
    if (isProcessingErrorCode(code) && typeof message === "string") return { code, message };
  }
  return {
    code: "INGESTION_FAILED",
    message: "Die Datei konnte nicht verarbeitet werden. Bitte versuchen Sie es erneut.",
  };
}
