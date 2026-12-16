import { describe, expect, it } from "vitest";
import { ingestInvoiceBuffer, MAX_FILE_BYTES } from "@/lib/file-ingestion";

const encoder = new TextEncoder();

describe("ingestInvoiceBuffer", () => {
  it("uses identical container and payload hashes for direct XML", async () => {
    const source = '<?xml version="1.0"?><Invoice>42</Invoice>';
    const bytes = encoder.encode(source);
    const result = await ingestInvoiceBuffer(bytes.buffer.slice(0) as ArrayBuffer, "invoice.xml");

    expect(result.rawXml).toBe(source);
    expect(result.fileInfo.isHybridContainer).toBe(false);
    expect(result.fileInfo.containerHash).toBe(result.fileInfo.xmlHash);
    expect(result.fileInfo.containerHash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("rejects a non-XML file even when its name ends in .xml", async () => {
    const bytes = encoder.encode("this is not XML");
    await expect(ingestInvoiceBuffer(bytes.buffer.slice(0) as ArrayBuffer, "spoofed.xml")).rejects.toMatchObject({
      code: "INVALID_CONTAINER",
    });
  });

  it("rejects non-UTF-8 XML bytes with a typed encoding error", async () => {
    const bytes = new Uint8Array([60, 73, 110, 118, 111, 105, 99, 101, 62, 0xff, 60, 47, 73, 110, 118, 111, 105, 99, 101, 62]);
    await expect(ingestInvoiceBuffer(bytes.buffer.slice(0) as ArrayBuffer, "broken.xml")).rejects.toMatchObject({ code: "STREAM_DECODE_FAILED" });
  });

  it("rejects a corrupted PDF without partial output", async () => {
    const bytes = encoder.encode("%PDF-1.7 truncated");
    await expect(ingestInvoiceBuffer(bytes.buffer.slice(0) as ArrayBuffer, "broken.pdf")).rejects.toMatchObject({ code: "INVALID_CONTAINER" });
  });

  it("enforces the 25 MB container limit", async () => {
    await expect(ingestInvoiceBuffer(new ArrayBuffer(MAX_FILE_BYTES + 1), "large.pdf")).rejects.toMatchObject({
      code: "FILE_TOO_LARGE",
    });
  });
});
