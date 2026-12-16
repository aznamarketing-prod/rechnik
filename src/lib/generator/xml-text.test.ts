import { describe, expect, it } from "vitest";
import { escapeXmlText } from "./xml-text";

describe("XML 1.0 text boundary", () => {
  it.each(["\u0000", "\u0008", "\u000b", "\u000c", "\u001b", "\ud800", "\udfff", "\ufffe", "\uffff"])("rejects an illegal code point", (character) => {
    expect(() => escapeXmlText(`A${character}B`)).toThrow(RangeError);
  });
  it("preserves valid whitespace, DEL, umlauts and astral characters", () => {
    expect(escapeXmlText("\t\n\r\u007fMüller 😀")).toBe("\t\n\r\u007fMüller 😀");
  });
  it("escapes only XML syntax without changing the text", () => {
    expect(escapeXmlText('&<>"\'')).toBe("&amp;&lt;&gt;&quot;&apos;");
  });
});