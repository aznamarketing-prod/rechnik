// Unified internal model: UBL and CII invoices are normalised into this shape.
export type InvoiceSyntax = "UBL" | "CII";
export type InvoiceFormat = "XRechnung" | "ZUGFeRD" | "Factur-X" | "Peppol BIS Billing" | "UBL (EN 16931)" | "CII" | "Unknown";
export type VatCategory = "S" | "AE" | "K" | "E" | "Z" | "O" | "G" | "L" | "M" | "UNKNOWN"; // UNKNOWN = missing/unrecognised code; S=standard, AE=reverse charge, K=intra-EU, E=exempt
export type UnitCode = "H87" | "HUR" | "DAY" | "KGM" | "MTR" | "C62" | (string & {});

export interface Address {
  street?: string;
  city?: string;
  postalCode?: string;
  countryCode: string; // ISO 3166-1 alpha-2
}

export interface Party {
  /** BT-27/BT-44 legal name, with BT-28/BT-45 trading name only as a display fallback. */
  name: string;
  legalRegistrationName?: string; // BT-27 / BT-44
  tradingName?: string; // BT-28 / BT-45
  vatId?: string; // BT-31 / BT-48 USt-IdNr.
  taxNumber?: string; // BT-32 / BT-49 Steuernummer or other tax registration
  taxRegistrationScheme?: string; // Source scheme of taxNumber, e.g. FC
  address: Address;
  contactEmail?: string;
}

export interface InvoiceLine {
  id: string;
  description: string;
  quantity: number;
  unitCode: UnitCode;
  unitNetPrice: number;
  vatRate: number; // percent
  vatCategory: VatCategory;
  netAmount: number;
  priceBaseQuantity: number;
  lineCharges?: number; // Sum of BG-28 line charges
  lineAllowances?: number; // Sum of BG-27 line allowances
}

export interface TaxBreakdown {
  category: VatCategory;
  rate: number;
  taxableAmount: number;
  taxAmount: number;
  exemptionReason?: string;
}

/** BT-84 account identifier; only identifiers matching the IBAN shape are exposed as iban. */
export type AccountSource = "cii-iban-id" | "cii-proprietary-id" | "ubl-account-id";
export type AccountClassification = "valid-iban" | "invalid-iban" | "other-account-identifier" | "unknown";

export interface CreditTransferAccount {
  identifier: string;
  scheme?: string;
  normalized?: string;
  /** Where the identifier came from; the scheme is interpreted only in that context. */
  source: AccountSource;
  classification: AccountClassification;
  /** Reason codes when not a valid IBAN (e.g. CHECKSUM, WRONG_LENGTH). */
  issues?: string[];
  iban?: string; // only when classification === "valid-iban"
  bic?: string; // BT-86
}

export interface PaymentTerms {
  /** Classified IBAN from the first payment instruction, if BT-84 has the IBAN shape. */
  iban?: string;
  account?: CreditTransferAccount;
  accountCount?: number;
  payeeName?: string; // BG-10, may differ from seller
  reference?: string; // BT-83
  termsNote?: string; // BT-20
  bic?: string;
  dueDate?: string; // ISO date
  skonto?: { percent: number; days: number };
  note?: string;
}

export interface Totals {
  lineTotal: number; // BT-106
  taxExclusive: number; // BT-109
  taxTotal: number; // BT-110 in invoice currency
  taxTotalAccountingCurrency?: number; // BT-111 in tax accounting currency
  taxAccountingCurrency?: string; // BT-6
  taxInclusive: number; // BT-112
  prepaid: number; // BT-113
  rounding: number; // BT-114
  payable: number; // BT-115
}

export interface UnifiedInvoice {
  syntax: InvoiceSyntax;
  format: InvoiceFormat;
  documentType: "INVOICE" | "CREDIT_NOTE";
  /** Declared specification identifier (UBL CustomizationID / CII guideline ID). */
  profileId: string;
  profileName: string; // e.g. "XRechnung", "EN 16931", "BASIC WL"
  number: string; // BT-1
  issueDate: string; // BT-2
  currency: string; // BT-5
  buyerReference?: string; // BT-10; for B2G XRechnung regularly the Leitweg-ID
  orderReference?: string; // BT-13, distinct from BT-10
  seller: Party;
  buyer: Party;
  lines: InvoiceLine[];
  taxes: TaxBreakdown[];
  totals: Totals;
  payment: PaymentTerms;
  notes: string[];
}

export type Severity = "error" | "warning" | "info";

export type ProcessingErrorCode =
  | "INGESTION_FAILED"
  | "INVALID_CONTAINER"
  | "FILE_TOO_LARGE"
  | "FILE_READ_FAILED"
  | "STREAM_DECODE_FAILED"
  | "PAYLOAD_TOO_LARGE"
  | "NO_EMBEDDED_XML"
  | "AMBIGUOUS_ATTACHMENTS"
  | "PDF_TRAVERSAL_LIMIT"
  | "XML_SYNTAX_ERROR"
  | "UNSUPPORTED_DOCUMENT_TYPE"
  | "UNSUPPORTED_PROFILE"
  | "RESOURCE_LIMIT_EXCEEDED"
  | "OPERATION_CANCELLED"
  | "INTERNAL_ENGINE_ERROR"
  | "XML_DTD_REJECTED";

export interface ProcessingError {
  code: ProcessingErrorCode;
  message: string;
  detail?: string;
}

export type ValidationTier = 1 | 2 | 3;

export type RuleStatus = "passed" | "failed" | "not_evaluable";

export interface RuleResult {
  status?: RuleStatus;
  ruleId: string; // Official rule ID or application-specific ERW-PRECHECK-* ID
  relatedRule?: string; // Official rule related to an application-specific heuristic
  tier: ValidationTier;
  severity: Severity;
  passed: boolean;
  message: string;
  xpath?: string;
}

export interface ValidationResult {
  status?: RuleStatus;
  hasUnevaluable?: boolean;
  valid: boolean;
  ruleVersion: string;
  checkedAt: string;
  profileName: string;
  results: RuleResult[];
}

export type KositStage = "schema" | "en16931" | "xrechnung" | "zugferd" | "peppol";

export interface KositFinding {
  stage: KositStage;
  ruleId: string;
  severity: Severity;
  message: string;
  location?: string;
}

export interface KositResult {
  validator?: "kosit" | "zugferd" | "peppol";
  profileName?: string;
  fileFingerprints?: Record<string, string>;
  performedStages?: KositStage[];
  status: "completed" | "no_scenario";
  accepted: boolean | null;
  configurationVersion: string;
  specification: string;
  scenarioName?: string;
  checkedAt: string;
  durationMs: number;
  manifestSha256: string;
  findings: KositFinding[];
}

export const TECHNICAL_PRECHECK_DISCLAIMER =
  "Technische Vorprüfung anhand ausgewählter Struktur- und Rechenregeln; keine steuerliche oder rechtliche Beratung oder Beurteilung.";

/** Evidence about the exact input bytes and the XML selected from a hybrid container. */
export interface TechnicalAuditReport {
  fileName: string;
  containerSha256: string;
  payloadXmlSha256: string;
  isHybridContainer: boolean;
  extractedAttachmentName?: string;
  checkedAt: string;
  ruleEngineVersion: string;
  disclaimer: string;
  notApplicable?: string[];
}

/** @deprecated Use TechnicalAuditReport; a single hash cannot identify both container and payload. */
export interface AuditReport {
  fileName: string;
  sha256: string;
  validation: ValidationResult;
}
