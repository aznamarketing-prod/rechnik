import { describe, expect, it } from "vitest";
import { isStandardAttachmentName } from "@/lib/pdf-extractor";
import { detectProfile } from "@/lib/parser/xml-parser";

describe("batch 3", () => {
  it("accepts only anchored standard attachment names", () => {
    expect(isStandardAttachmentName("factur-x.xml")).toBe(true);
    expect(isStandardAttachmentName("dir/zugferd-invoice.xml")).toBe(true);
    expect(isStandardAttachmentName("xrechnung.xml")).toBe(true);
    expect(isStandardAttachmentName("factur-x_audit.xml")).toBe(false);
    expect(isStandardAttachmentName("my-factur-x.xml")).toBe(false);
  });
  it("detects Peppol BIS Billing only by its exact identifier", () => {
    expect(detectProfile("urn:fdc:peppol.eu:2017:poacc:billing:3.0")).toBe("Peppol BIS Billing 3.0");
    expect(detectProfile("urn:factur-x.eu:1p0:basic-wl")).toBe("BASIC WL");
  });
});
