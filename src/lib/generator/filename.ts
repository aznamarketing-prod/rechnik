import type { GeneratorFormat } from "./model";

function safeSegment(value: string, fallback: string, maxLength: number): string {
  const cleaned = value.normalize("NFC").trim().slice(0, maxLength)
    .replace(/[^\p{L}\p{N}_-]+/gu, "-")
    .replace(/-+/g, "-")
    .replace(/^[-_]+|[-_]+$/g, "");
  return cleaned || fallback;
}

/** Cross-platform, chronologically sortable download name. No folder or device APIs are used. */
export function buildInvoiceFileName(params: {
  issueDate: string;
  invoiceNumber: string;
  buyerName: string;
  format: GeneratorFormat;
}): string {
  const month = /^\d{4}-(?:0[1-9]|1[0-2])-\d{2}$/.test(params.issueDate) ? params.issueDate.slice(0, 7) : "ohne-Datum";
  const number = safeSegment(params.invoiceNumber, "Rechnung", 60);
  const buyer = safeSegment(params.buyerName, "Kunde", 30);
  const label = params.format === "zugferd" ? "ZUGFeRD" : params.format === "peppol" ? "Peppol" : "XRechnung";
  const extension = params.format === "zugferd" ? "pdf" : "xml";
  return `${month}_${number}_${buyer}_${label}.${extension}`;
}
