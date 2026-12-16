import { describe, expect, it } from "vitest";
import { toProcessingError } from "./processing-error";
import { InvoiceExtractionError, XmlParseError } from "./processing-errors";

describe("lightweight error normalization", () => {
  it.each([
    ["XML_MALFORMED", "XML_SYNTAX_ERROR"],
    ["XML_DTD_REJECTED", "XML_DTD_REJECTED"],
    ["XML_UNKNOWN_DOCUMENT", "UNSUPPORTED_DOCUMENT_TYPE"],
  ] as const)("preserves the mapping for %s", (from, to) => {
    expect(toProcessingError(new XmlParseError(from, "test"))).toEqual({ code: to, message: "test" });
  });
  it("preserves extraction failures", () => {
    expect(toProcessingError(new InvoiceExtractionError("NO_EMBEDDED_XML", "test"))).toEqual({ code: "NO_EMBEDDED_XML", message: "test" });
  });
  it("preserves plain errors received from workers", () => {
    expect(toProcessingError({ code: "FILE_TOO_LARGE", message: "test" })).toEqual({ code: "FILE_TOO_LARGE", message: "test" });
  });
});