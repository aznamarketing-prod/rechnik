import { createInitialGeneratorDraft, type GeneratorDraft } from "@/lib/generator/model";
import { serializeXRechnung } from "@/lib/generator/xrechnung";

export const SAMPLE_INVOICE_FILENAME = "Rechnik-Beispiel-XRechnung.xml";

/** Fictitious, clearly marked example data. Serialized by the same code path as real generator output. */
export function createSampleInvoiceDraft(): GeneratorDraft {
  return {
    ...createInitialGeneratorDraft(),
    format: "xrechnung",
    invoiceNumber: "BEISPIEL-2026-001",
    issueDate: "2026-11-02",
    dueDate: "2026-11-16",
    buyerReference: "991-12345-67",
    orderReference: "",
    seller: {
      name: "Beispiel Grafikdesign (fiktiv)",
      contactName: "Mia Muster",
      street: "Musterstraße 1",
      postalCode: "10115",
      city: "Berlin",
      countryCode: "DE",
      email: "rechnung@example.com",
      phone: "+49 30 000000",
      vatId: "DE123456789",
      taxNumber: "",
    },
    buyer: {
      name: "Beispiel Agentur GmbH (fiktiv)",
      contactName: "Max Beispiel",
      street: "Beispielweg 5",
      postalCode: "20095",
      city: "Hamburg",
      countryCode: "DE",
      email: "eingang@example.org",
      phone: "",
      vatId: "",
      taxNumber: "",
    },
    lines: [
      { id: "1", description: "Logo-Entwurf inkl. zwei Korrekturschleifen", quantity: 1, unitCode: "H87", unitNetPrice: 480, taxRate: 19 },
      { id: "2", description: "Gestaltung Geschäftsausstattung", quantity: 6.5, unitCode: "HUR", unitNetPrice: 75, taxRate: 19 },
    ],
    taxMode: "standard19",
    iban: "DE89 3704 0044 0532 0130 00",
    paymentReference: "BEISPIEL-2026-001",
    note: "Dies ist eine fiktive Beispielrechnung von Rechnik.",
    girocode: false,
  };
}

export function buildSampleInvoiceXml(): string {
  return serializeXRechnung(createSampleInvoiceDraft());
}

export function buildSampleInvoiceFile(): File {
  return new File([buildSampleInvoiceXml()], SAMPLE_INVOICE_FILENAME, { type: "application/xml" });
}
