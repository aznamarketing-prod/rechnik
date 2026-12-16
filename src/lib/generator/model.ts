export type GeneratorDocumentType = "380" | "381";
export type GeneratorTaxMode = "standard19" | "reduced7" | "smallBusiness" | "reverseCharge" | "intraCommunity";
export type GeneratorFormat = "xrechnung" | "peppol" | "zugferd";

/** Seller country is fixed to DE; buyers may be in Germany or another EU member state. */
export const EU_COUNTRY_CODES = [
  "DE", "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "GR", "HU", "IE",
  "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE",
] as const;
export type GeneratorCountryCode = (typeof EU_COUNTRY_CODES)[number];

/** Peppol EAS schemes offered in the wizard (subset of the pinned EAS list). */
export const PEPPOL_ENDPOINT_SCHEMES = ["9930", "0204", "0088", "0208", "9957"] as const;
export type PeppolEndpointScheme = (typeof PEPPOL_ENDPOINT_SCHEMES)[number];
export interface GeneratorEndpoint {
  scheme: PeppolEndpointScheme;
  id: string;
}
export type GeneratorUnit = "H87" | "HUR" | "DAY" | "C62";

export interface GeneratorParty {
  name: string;
  contactName: string;
  street: string;
  postalCode: string;
  city: string;
  countryCode: GeneratorCountryCode;
  email: string;
  phone: string;
  vatId: string;
  taxNumber: string;
}

export interface GeneratorLine {
  id: string;
  description: string;
  quantity: number;
  unitCode: GeneratorUnit;
  unitNetPrice: number;
  /** Per-line S rate. Ignored for the document-wide E/AE/K scenarios. */
  taxRate?: 19 | 7;
}

export interface GeneratorDraft {
  documentType: GeneratorDocumentType;
  format: GeneratorFormat;
  /** BT-34 / BT-49 Peppol electronic addresses; XRechnung uses the e-mail address (EM). */
  sellerEndpoint: GeneratorEndpoint;
  buyerEndpoint: GeneratorEndpoint;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  /** BT-25 / BT-26, mandatory identifier for commercial credit notes (381). */
  precedingInvoiceNumber: string;
  precedingInvoiceDate: string;
  /**
   * § 14 Abs. 4 Nr. 6 UStG: "issueDate" states that delivery/performance happened on the
   * invoice date (invoices only); "specific" uses deliveryDate. Serialized as BT-72.
   */
  deliveryDateMode: "issueDate" | "specific";
  /** BT-72 when deliveryDateMode is "specific"; required for intra-community supplies (BR-IC-11). */
  deliveryDate: string;
  buyerReference: string;
  orderReference: string;
  seller: GeneratorParty;
  buyer: GeneratorParty;
  lines: GeneratorLine[];
  taxMode: GeneratorTaxMode;
  iban: string;
  paymentReference: string;
  note: string;
  /** EPC-QR (GiroCode) on the PDF; only for invoices (380) with an EEA IBAN. */
  girocode: boolean;
  /** Normalised opaque JPEG data URL, or "". Visual only; never part of the XML. */
  logo: string;
  /** #RRGGBB accent, or "". */
  accentColor: string;
}

export const emptyParty = (): GeneratorParty => ({
  name: "",
  contactName: "",
  street: "",
  postalCode: "",
  city: "",
  countryCode: "DE",
  email: "",
  phone: "",
  vatId: "",
  taxNumber: "",
});

export const createInitialGeneratorDraft = (): GeneratorDraft => ({
  documentType: "380",
  format: "zugferd",
  sellerEndpoint: { scheme: "9930", id: "" },
  buyerEndpoint: { scheme: "9930", id: "" },
  invoiceNumber: "",
  issueDate: "",
  dueDate: "",
  precedingInvoiceNumber: "",
  precedingInvoiceDate: "",
  deliveryDateMode: "issueDate",
  deliveryDate: "",
  buyerReference: "",
  orderReference: "",
  seller: emptyParty(),
  buyer: emptyParty(),
  lines: [{ id: "1", description: "", quantity: 1, unitCode: "H87", unitNetPrice: 0, taxRate: 19 }],
  taxMode: "standard19",
  iban: "",
  paymentReference: "",
  note: "",
  girocode: true,
  logo: "",
  accentColor: "",
});

/**
 * The BT-72 date written to XML and PDF. Invoices (380) always carry one; for corrections (381)
 * "issueDate" means "not stated", because the correction date is not the original performance date.
 */
export function effectiveDeliveryDate(draft: Pick<GeneratorDraft, "documentType" | "deliveryDateMode" | "deliveryDate" | "issueDate">): string {
  if (draft.deliveryDateMode === "specific") return draft.deliveryDate;
  return draft.documentType === "380" ? draft.issueDate : "";
}
