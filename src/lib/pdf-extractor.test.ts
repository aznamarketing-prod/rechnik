import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRef } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { extractEmbeddedXml } from "@/lib/pdf-extractor";

const xml = (value: string) =>
  `data:application/xml;base64,${window.btoa(`<?xml version="1.0" encoding="UTF-8"?><Invoice>${value}</Invoice>`)}`;

async function documentWithAttachments() {
  const document = await PDFDocument.create();
  document.addPage();
  return document;
}

describe("extractEmbeddedXml", () => {
  it("extracts a standard ZUGFeRD/Factur-X attachment", async () => {
    const document = await documentWithAttachments();
    await document.attach(xml("standard"), "factur-x.xml", { mimeType: "application/xml" });
    const result = await extractEmbeddedXml(await document.save());

    expect(result.attachmentName).toBe("factur-x.xml");
    expect(new TextDecoder().decode(result.bytes)).toContain("<Invoice>standard</Invoice>");
  });

  it("traverses nested PDF name-tree kids", async () => {
    const document = await documentWithAttachments();
    await document.attach(xml("nested"), "zugferd-invoice.xml", { mimeType: "application/xml" });
    await document.flush();
    const names = document.catalog.lookup(PDFName.of("Names"), PDFDict);
    const embedded = names.lookup(PDFName.of("EmbeddedFiles"), PDFDict);
    const entries = embedded.lookup(PDFName.of("Names"), PDFArray);
    const child = document.context.obj({});
    child.set(PDFName.of("Names"), entries);
    embedded.delete(PDFName.of("Names"));
    embedded.set(PDFName.of("Kids"), document.context.obj([document.context.register(child)]));

    const result = await extractEmbeddedXml(await document.save());
    expect(new TextDecoder().decode(result.bytes)).toContain("nested");
  });

  it("also resolves file specs listed only as associated files", async () => {
    const document = await documentWithAttachments();
    await document.attach(xml("associated"), "factur-x.xml", { mimeType: "application/xml" });
    await document.flush();
    const names = document.catalog.lookup(PDFName.of("Names"), PDFDict);
    const embedded = names.lookup(PDFName.of("EmbeddedFiles"), PDFDict);
    const entries = embedded.lookup(PDFName.of("Names"), PDFArray);
    const fileSpecRef = entries.get(1);
    expect(fileSpecRef).toBeInstanceOf(PDFRef);
    document.catalog.set(PDFName.of("AF"), document.context.obj([fileSpecRef]));
    names.delete(PDFName.of("EmbeddedFiles"));

    const result = await extractEmbeddedXml(await document.save());
    expect(new TextDecoder().decode(result.bytes)).toContain("associated");
  });

  it("rejects multiple possible XML invoices instead of guessing", async () => {
    const document = await documentWithAttachments();
    await document.attach(xml("one"), "one.xml", { mimeType: "application/xml" });
    await document.attach(xml("two"), "two.xml", { mimeType: "application/xml" });

    await expect(extractEmbeddedXml(await document.save())).rejects.toMatchObject({ code: "AMBIGUOUS_ATTACHMENTS" });
  });

  it("rejects PDFs without an XML payload", async () => {
    const document = await documentWithAttachments();
    await document.attach("not an invoice", "notes.txt", { mimeType: "text/plain" });

    await expect(extractEmbeddedXml(await document.save())).rejects.toMatchObject({ code: "NO_EMBEDDED_XML" });
  });
});
