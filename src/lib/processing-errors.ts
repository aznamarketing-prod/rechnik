import type { ProcessingErrorCode } from "@/types/invoice";

export type ExtractionErrorCode = Extract<ProcessingErrorCode,
  | "INVALID_CONTAINER" | "NO_EMBEDDED_XML" | "AMBIGUOUS_ATTACHMENTS"
  | "PDF_TRAVERSAL_LIMIT" | "STREAM_DECODE_FAILED" | "PAYLOAD_TOO_LARGE"
  | "FILE_TOO_LARGE" | "FILE_READ_FAILED" | "UNSUPPORTED_DOCUMENT_TYPE"
>;

export class InvoiceExtractionError extends Error {
  constructor(readonly code: ExtractionErrorCode, message: string) {
    super(message);
    this.name = "InvoiceExtractionError";
  }
}

export type XmlParseErrorCode = "XML_MALFORMED" | "XML_DTD_REJECTED" | "XML_UNKNOWN_DOCUMENT";
export class XmlParseError extends Error {
  constructor(readonly code: XmlParseErrorCode, message: string) {
    super(message);
    this.name = "XmlParseError";
  }
}