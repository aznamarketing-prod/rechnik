import { XMLParser, XMLValidator } from "fast-xml-parser";
import { checkIban, normalizeIban } from "@/lib/iban/iban";
import { XmlParseError } from "@/lib/processing-errors";
export { XmlParseError, type XmlParseErrorCode } from "@/lib/processing-errors";
import type { AccountSource, CreditTransferAccount, InvoiceLine, Party, TaxBreakdown, UnifiedInvoice, VatCategory } from "@/types/invoice";

export const NS = {
  ublInvoice: "urn:oasis:names:specification:ubl:schema:xsd:Invoice-2",
  ublCreditNote: "urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2",
  cbc: "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2",
  cac: "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2",
  cii: "urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100",
  ram: "urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100",
  udt: "urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100",
} as const;

type Raw = Record<string, unknown>;
/** Element plus the in-scope prefix→namespace map (namespace-aware, prefix-agnostic lookup). */
export class El {
  constructor(readonly raw: unknown, readonly ns: Map<string, string>) {}
  private static scope(raw: unknown, parent: Map<string, string>): Map<string, string> {
    if (!raw || typeof raw !== "object") return parent;
    let map = parent;
    for (const [k, v] of Object.entries(raw as Raw)) {
      if (k === "@_xmlns" || k.startsWith("@_xmlns:")) {
        if (map === parent) map = new Map(parent);
        map.set(k === "@_xmlns" ? "" : k.slice(8), String(v));
      }
    }
    return map;
  }
  static of(raw: unknown, parent: Map<string, string>) {
    return new El(raw, El.scope(raw, parent));
  }
  all(ns: string, local: string): El[] {
    if (!this.raw || typeof this.raw !== "object") return [];
    const out: El[] = [];
    for (const [key, value] of Object.entries(this.raw as Raw)) {
      if (key.startsWith("@_") || key === "#text") continue;
      const i = key.indexOf(":");
      const prefix = i < 0 ? "" : key.slice(0, i);
      if ((i < 0 ? key : key.slice(i + 1)) !== local) continue;
      // An element's own xmlns declarations apply to its name, so resolve the child's scope before matching.
      for (const item of Array.isArray(value) ? value : [value]) {
        const child = El.of(item, this.ns);
        if (child.ns.get(prefix) === ns) out.push(child);
      }
    }
    return out;
  }
  attrNs(ns: string, local: string): string | undefined {
    if (!this.raw || typeof this.raw !== "object") return undefined;
    for (const [key, value] of Object.entries(this.raw as Raw)) {
      if (!key.startsWith("@_") || key === "@_xmlns" || key.startsWith("@_xmlns:")) continue;
      const name = key.slice(2);
      const i = name.indexOf(":");
      if ((i < 0 ? name : name.slice(i + 1)) !== local) continue;
      // Unprefixed attributes are in no namespace (default xmlns does not apply).
      const attrNs = i < 0 ? "" : this.ns.get(name.slice(0, i));
      if (attrNs === ns) return String(value);
    }
    return undefined;
  }
  one(ns: string, local: string): El | undefined {
    return this.all(ns, local)[0];
  }
  path(...steps: [string, string][]): El | undefined {
    let cur: El | undefined = this;
    for (const [ns, local] of steps) cur = cur?.one(ns, local);
    return cur;
  }
  text(): string | undefined {
    const r = this.raw;
    if (typeof r === "string" || typeof r === "number") return decodeEntities(String(r)).trim() || undefined;
    if (r && typeof r === "object" && "#text" in r) return decodeEntities(String((r as Raw)["#text"])).trim() || undefined;
    return undefined;
  }
  attr(name: string): string | undefined {
    const r = this.raw;
    return r && typeof r === "object" ? ((r as Raw)[`@_${name}`] as string | undefined) : undefined;
  }
}

/** Strict DTD-less entity decoding: 5 predefined entities + W3C XML 1.0 code points; anything else throws XML_MALFORMED. */
export function decodeEntities(value: string): string {
  return value.replace(/&([a-zA-Z0-9#]+);/g, (m, e: string) => {
    const map: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
    if (e[0] !== "#") {
      const hit = map[e];
      if (hit !== undefined) return hit;
      throw new XmlParseError("XML_MALFORMED", `Nicht auflösbare Entität „${m}“. Ohne DTD sind nur &amp;, &lt;, &gt;, &quot;, &apos; und numerische Zeichenreferenzen zulässig.`);
    }
    const isHex = e[1]?.toLowerCase() === "x";
    const digits = isHex ? e.slice(2) : e.slice(1);
    const code = (isHex ? /^[0-9a-fA-F]+$/ : /^\d+$/).test(digits) ? parseInt(digits, isHex ? 16 : 10) : Number.NaN;
    const valid = Number.isFinite(code) && (code === 0x9 || code === 0xa || code === 0xd || (code >= 0x20 && code <= 0xd7ff) || (code >= 0xe000 && code <= 0xfffd) || (code >= 0x10000 && code <= 0x10ffff));
    if (!valid) throw new XmlParseError("XML_MALFORMED", `Ungültige XML-Zeichenreferenz ${m} (außerhalb des nach XML 1.0 zulässigen Bereichs).`);
    return String.fromCodePoint(code);
  });
}

/** Linear prolog scan: skips declaration/PIs/comments, rejects DOCTYPE before the root element. */
export function assertNoDoctypeInProlog(xml: string): void {
  const len = xml.length;
  let i = 0;
  while (i < len) {
    if (xml[i] !== "<") { i++; continue; }
    if (xml.startsWith("<!--", i)) {
      const end = xml.indexOf("-->", i + 4);
      if (end === -1) throw new XmlParseError("XML_MALFORMED", "Nicht geschlossener XML-Kommentar im Prolog.");
      i = end + 3; continue;
    }
    if (xml.startsWith("<?", i)) {
      const end = xml.indexOf("?>", i + 2);
      if (end === -1) throw new XmlParseError("XML_MALFORMED", "Nicht geschlossene Verarbeitungsanweisung im Prolog.");
      i = end + 2; continue;
    }
    if (xml.slice(i, i + 9).toUpperCase() === "<!DOCTYPE") throw new XmlParseError("XML_DTD_REJECTED", "XML mit DOCTYPE/DTD wird aus Sicherheitsgründen nicht verarbeitet.");
    const c = xml.charCodeAt(i + 1);
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c === 58) return;
    i++;
  }
}

const VAT_CATEGORIES = new Set(["S", "Z", "E", "AE", "K", "G", "O", "L", "M"]);
/** Closed EN 16931 UNCL5305 subset; never defaults to "S". */
export function parseVatCategory(val?: string): VatCategory {
  const t = val?.trim();
  return t && VAT_CATEGORIES.has(t) ? (t as VatCategory) : "UNKNOWN";
}

/** CII date: format 102 (CCYYMMDD) only, calendar-checked; anything else → undefined. */
export function parseCiiDate(text?: string, format?: string): string | undefined {
  const t = text?.trim();
  if (!t || (format !== undefined && format !== "102") || !/^\d{8}$/.test(t)) return undefined;
  const y = +t.slice(0, 4), mo = +t.slice(4, 6), d = +t.slice(6, 8);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return undefined;
  return `${t.slice(0, 4)}-${t.slice(4, 6)}-${t.slice(6, 8)}`;
}

const num = (el?: El) => {
  const n = Number(el?.text());
  return Number.isFinite(n) ? n : 0;
};
const ciiDate = (el?: El) => parseCiiDate(el?.text(), el?.attr("format"));
const def = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== "")) as { [K in keyof T]: Exclude<T[K], undefined> };
/** Required decimal: missing or malformed → NaN so arithmetic checks report "nicht auswertbar" instead of silently using 0. */
const dec = (el?: El) => {
  const t = el?.text()?.trim();
  return t && /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : Number.NaN;
};
/** Optional base quantity (BT-149): missing → 1; present but invalid or ≤ 0 → NaN (no silent repair). */
const baseQty = (el?: El) => {
  if (!el || el.text() === undefined || el.text()?.trim() === "") return 1;
  const n = dec(el);
  return n > 0 ? n : Number.NaN;
};
/** Optional amount (BT-110/113/114): absent → 0; present but malformed → NaN. */
const optDec = (el?: El) => (el ? dec(el) : 0);
const isTrue = (value?: string) => value?.trim().toLowerCase() === "true" || value?.trim() === "1";

/** Preserve the raw BT-84 identifier while only classifying IBAN-shaped values as IBANs. */
const PLACEHOLDER = /^(?:[?\-_.x*\/]+|n\/?a|none|null|unknown|not provided|keine angabe|tbd)$/i;
/** Classify BT-84 by source context; never let empty/placeholder input pass as a real account. */
export function classifyAccount(identifier: string | undefined, bic: string | undefined, scheme: string | undefined, source: AccountSource): CreditTransferAccount | undefined {
  if (identifier === undefined) return undefined;
  const trimmed = identifier.trim();
  const normalized = normalizeIban(trimmed);
  const base = { identifier, scheme, source, bic };
  if (!trimmed || PLACEHOLDER.test(trimmed)) return def({ ...base, classification: "unknown" as const });
  // UBL: only an explicit "IBAN" scheme declares an IBAN; otherwise IBAN shape is evidence, not proof.
  const declaredIban = source === "cii-iban-id" || (source === "ubl-account-id" && scheme?.toUpperCase() === "IBAN");
  const ibanShaped = /^[A-Z]{2}[0-9]{2}[A-Z0-9]{8,30}$/.test(normalized);
  if (declaredIban || (source === "ubl-account-id" && !scheme && ibanShaped)) {
    const check = checkIban(normalized);
    if (check.valid) return def({ ...base, normalized, classification: "valid-iban" as const, iban: normalized });
    if (declaredIban) return def({ ...base, normalized, classification: "invalid-iban" as const, issues: [check.issue] });
    return def({ ...base, normalized, classification: "unknown" as const, issues: [check.issue] });
  }
  if (source === "cii-proprietary-id" || (source === "ubl-account-id" && scheme)) {
    return def({ ...base, classification: "other-account-identifier" as const });
  }
  return def({ ...base, classification: "unknown" as const });
}

export function detectProfile(id: string): string {
  const s = id.toLowerCase();
  if (s.includes("xrechnung")) return "XRechnung";
  if (s.includes("urn:fdc:peppol.eu:2017:poacc:billing:3.0")) return "Peppol BIS Billing 3.0";
  if (s.includes("minimum")) return "MINIMUM";
  if (s.includes("basicwl") || s.includes("basic-wl") || s.includes("basic_wl")) return "BASIC WL";
  if (s.includes("extended")) return "EXTENDED";
  if (s.includes(":basic")) return "BASIC";
  if (s.includes("urn:cen.eu:en16931:2017")) return "EN 16931";
  return "Unbekannt";
}

const { cbc, cac, ram, udt } = NS;

function ublParty(p?: El): Party {
  const legalName = p?.path([cac, "PartyLegalEntity"], [cbc, "RegistrationName"])?.text();
  const tradingName = p?.path([cac, "PartyName"], [cbc, "Name"])?.text();
  const taxSchemes = p?.all(cac, "PartyTaxScheme") ?? [];
  const vat = taxSchemes.find((t) => t.path([cac, "TaxScheme"], [cbc, "ID"])?.text()?.toUpperCase() === "VAT");
  const other = taxSchemes.find((t) => t !== vat);
  const a = p?.one(cac, "PostalAddress");
  return def({
    name: legalName ?? tradingName ?? "",
    legalRegistrationName: legalName,
    tradingName,
    vatId: vat?.one(cbc, "CompanyID")?.text(),
    taxNumber: other?.one(cbc, "CompanyID")?.text(),
    taxRegistrationScheme: other?.path([cac, "TaxScheme"], [cbc, "ID"])?.text(),
    contactEmail: p?.path([cac, "Contact"], [cbc, "ElectronicMail"])?.text(),
    address: def({
      street: a?.one(cbc, "StreetName")?.text(),
      city: a?.one(cbc, "CityName")?.text(),
      postalCode: a?.one(cbc, "PostalZone")?.text(),
      countryCode: a?.path([cac, "Country"], [cbc, "IdentificationCode"])?.text() ?? "",
    }),
  });
}

function mapUbl(root: El, credit: boolean): UnifiedInvoice {
  const profileId = root.one(cbc, "CustomizationID")?.text() ?? "";
  const profileName = detectProfile(profileId);
  const currency = root.one(cbc, "DocumentCurrencyCode")?.text() ?? "";
  const taxAccountingCurrency = root.one(cbc, "TaxCurrencyCode")?.text();
  const lineTag = credit ? "CreditNoteLine" : "InvoiceLine";
  const lines: InvoiceLine[] = root.all(cac, lineTag).map((l) => {
    const q = l.one(cbc, credit ? "CreditedQuantity" : "InvoicedQuantity");
    const tax = l.path([cac, "Item"], [cac, "ClassifiedTaxCategory"]);
    const base = baseQty(l.path([cac, "Price"], [cbc, "BaseQuantity"]));
    let lineCharges = 0;
    let lineAllowances = 0;
    for (const ac of l.all(cac, "AllowanceCharge")) {
      const amount = dec(ac.one(cbc, "Amount"));
      if (isTrue(ac.one(cbc, "ChargeIndicator")?.text())) lineCharges += amount;
      else lineAllowances += amount;
    }
    return {
      id: l.one(cbc, "ID")?.text() ?? "",
      description: l.path([cac, "Item"], [cbc, "Name"])?.text() ?? "",
      quantity: dec(q),
      unitCode: q?.attr("unitCode") ?? "",
      unitNetPrice: dec(l.path([cac, "Price"], [cbc, "PriceAmount"])),
      priceBaseQuantity: base,
      vatCategory: parseVatCategory(tax?.one(cbc, "ID")?.text()),
      vatRate: num(tax?.one(cbc, "Percent")),
      netAmount: dec(l.one(cbc, "LineExtensionAmount")),
      ...(lineCharges !== 0 ? { lineCharges } : {}),
      ...(lineAllowances !== 0 ? { lineAllowances } : {}),
    };
  });
  const taxTotals = root.all(cac, "TaxTotal");
  const docTax = taxTotals.find((t) => t.one(cbc, "TaxAmount")?.attr("currencyID") === currency);
  const accountingTax = taxAccountingCurrency
    ? taxTotals.find((t) => t.one(cbc, "TaxAmount")?.attr("currencyID") === taxAccountingCurrency)
    : undefined;
  const taxes: TaxBreakdown[] = taxTotals.flatMap((t) => t.all(cac, "TaxSubtotal")).map((st) => {
    const c = st.one(cac, "TaxCategory");
    return def({
      category: parseVatCategory(c?.one(cbc, "ID")?.text()),
      rate: num(c?.one(cbc, "Percent")),
      taxableAmount: dec(st.one(cbc, "TaxableAmount")),
      taxAmount: dec(st.one(cbc, "TaxAmount")),
      exemptionReason: c?.one(cbc, "TaxExemptionReason")?.text() ?? c?.one(cbc, "TaxExemptionReasonCode")?.text(),
    });
  });
  const m = root.one(cac, "LegalMonetaryTotal");
  const means = root.all(cac, "PaymentMeans");
  const acct = means[0]?.one(cac, "PayeeFinancialAccount");
  const account = classifyAccount(
    acct?.one(cbc, "ID")?.text(),
    acct?.path([cac, "FinancialInstitutionBranch"], [cbc, "ID"])?.text(),
    acct?.one(cbc, "ID")?.attr("schemeID"),
    "ubl-account-id",
  );
  return {
    syntax: "UBL",
    format: profileName === "XRechnung" ? "XRechnung" : profileName === "Peppol BIS Billing 3.0" ? "Peppol BIS Billing" : profileName === "EN 16931" ? "UBL (EN 16931)" : "Unknown",
    documentType: credit ? "CREDIT_NOTE" : "INVOICE",
    profileId,
    profileName,
    number: root.one(cbc, "ID")?.text() ?? "",
    issueDate: root.one(cbc, "IssueDate")?.text() ?? "",
    currency,
    ...def({
      buyerReference: root.one(cbc, "BuyerReference")?.text(),
      orderReference: root.path([cac, "OrderReference"], [cbc, "ID"])?.text(),
    }),
    seller: ublParty(root.path([cac, "AccountingSupplierParty"], [cac, "Party"])),
    buyer: ublParty(root.path([cac, "AccountingCustomerParty"], [cac, "Party"])),
    lines,
    taxes,
    totals: {
      lineTotal: dec(m?.one(cbc, "LineExtensionAmount")),
      taxExclusive: dec(m?.one(cbc, "TaxExclusiveAmount")),
      taxTotal: taxTotals.length === 0 ? 0 : docTax ? dec(docTax.one(cbc, "TaxAmount")) : Number.NaN,
      ...def({
        taxTotalAccountingCurrency: taxAccountingCurrency !== currency ? (accountingTax ? num(accountingTax.one(cbc, "TaxAmount")) : undefined) : undefined,
        taxAccountingCurrency: taxAccountingCurrency !== currency ? taxAccountingCurrency : undefined,
      }),
      taxInclusive: dec(m?.one(cbc, "TaxInclusiveAmount")),
      prepaid: optDec(m?.one(cbc, "PrepaidAmount")),
      rounding: optDec(m?.one(cbc, "PayableRoundingAmount")),
      payable: dec(m?.one(cbc, "PayableAmount")),
    },
    payment: def({
      iban: account?.iban,
      account,
      bic: account?.bic,
      accountCount: means.length || undefined,
      dueDate: root.one(cbc, "DueDate")?.text(),
      payeeName: root.path([cac, "PayeeParty"], [cac, "PartyName"], [cbc, "Name"])?.text(),
      reference: means[0]?.one(cbc, "PaymentID")?.text(),
      termsNote: root.path([cac, "PaymentTerms"], [cbc, "Note"])?.text(),
    }),
    notes: root.all(cbc, "Note").map((n) => n.text() ?? "").filter(Boolean),
  };
}

function ciiParty(p?: El): Party {
  const legalName = p?.one(ram, "Name")?.text();
  const tradingName = p?.path([ram, "SpecifiedLegalOrganization"], [ram, "TradingBusinessName"])?.text();
  const regs = p?.all(ram, "SpecifiedTaxRegistration") ?? [];
  const vat = regs.find((r) => r.one(ram, "ID")?.attr("schemeID") === "VA");
  const other = regs.find((r) => r !== vat);
  const a = p?.one(ram, "PostalTradeAddress");
  return def({
    name: legalName ?? tradingName ?? "",
    legalRegistrationName: legalName,
    tradingName,
    vatId: vat?.one(ram, "ID")?.text(),
    taxNumber: other?.one(ram, "ID")?.text(),
    taxRegistrationScheme: other?.one(ram, "ID")?.attr("schemeID"),
    contactEmail: p?.path([ram, "URIUniversalCommunication"], [ram, "URIID"])?.text(),
    address: def({
      street: a?.one(ram, "LineOne")?.text(),
      city: a?.one(ram, "CityName")?.text(),
      postalCode: a?.one(ram, "PostcodeCode")?.text(),
      countryCode: a?.one(ram, "CountryID")?.text() ?? "",
    }),
  });
}

function mapCii(root: El, hybrid: boolean): UnifiedInvoice {
  const profileId = root.path([NS.cii, "ExchangedDocumentContext"], [ram, "GuidelineSpecifiedDocumentContextParameter"], [ram, "ID"])?.text() ?? "";
  const profileName = detectProfile(profileId);
  const doc = root.one(NS.cii, "ExchangedDocument");
  const tx = root.one(NS.cii, "SupplyChainTradeTransaction");
  const ag = tx?.one(ram, "ApplicableHeaderTradeAgreement");
  const st = tx?.one(ram, "ApplicableHeaderTradeSettlement");
  const currency = st?.one(ram, "InvoiceCurrencyCode")?.text() ?? "";
  const taxAccountingCurrency = st?.one(ram, "TaxBasisCurrencyCode")?.text();
  const sum = st?.one(ram, "SpecifiedTradeSettlementHeaderMonetarySummation");
  const taxTotal = sum?.all(ram, "TaxTotalAmount") ?? [];
  const accountingTax = taxAccountingCurrency ? taxTotal.find((t) => t.attr("currencyID") === taxAccountingCurrency) : undefined;
  const means = st?.all(ram, "SpecifiedTradeSettlementPaymentMeans") ?? [];
  const terms = st?.one(ram, "SpecifiedTradePaymentTerms");
  const lines: InvoiceLine[] = (tx?.all(ram, "IncludedSupplyChainTradeLineItem") ?? []).map((l) => {
    const price = l.path([ram, "SpecifiedLineTradeAgreement"], [ram, "NetPriceProductTradePrice"]);
    const q = l.path([ram, "SpecifiedLineTradeDelivery"], [ram, "BilledQuantity"]);
    const ls = l.one(ram, "SpecifiedLineTradeSettlement");
    const tax = ls?.one(ram, "ApplicableTradeTax");
    let lineCharges = 0;
    let lineAllowances = 0;
    for (const ac of ls?.all(ram, "SpecifiedTradeAllowanceCharge") ?? []) {
      const amount = dec(ac.one(ram, "ActualAmount"));
      if (isTrue(ac.path([ram, "ChargeIndicator"], [udt, "Indicator"])?.text())) lineCharges += amount;
      else lineAllowances += amount;
    }
    return {
      id: l.path([ram, "AssociatedDocumentLineDocument"], [ram, "LineID"])?.text() ?? "",
      description: l.path([ram, "SpecifiedTradeProduct"], [ram, "Name"])?.text() ?? "",
      quantity: dec(q),
      unitCode: q?.attr("unitCode") ?? "",
      unitNetPrice: dec(price?.one(ram, "ChargeAmount")),
      priceBaseQuantity: baseQty(price?.one(ram, "BasisQuantity")),
      vatCategory: parseVatCategory(tax?.one(ram, "CategoryCode")?.text()),
      vatRate: num(tax?.one(ram, "RateApplicablePercent")),
      netAmount: dec(ls?.path([ram, "SpecifiedTradeSettlementLineMonetarySummation"], [ram, "LineTotalAmount"])),
      ...(lineCharges !== 0 ? { lineCharges } : {}),
      ...(lineAllowances !== 0 ? { lineAllowances } : {}),
    };
  });
  const financialAccount = means[0]?.one(ram, "PayeePartyCreditorFinancialAccount");
  const ibanId = financialAccount?.one(ram, "IBANID");
  const proprietaryId = financialAccount?.one(ram, "ProprietaryID");
  const account = classifyAccount(
    ibanId?.text() ?? proprietaryId?.text(),
    means[0]?.path([ram, "PayeeSpecifiedCreditorFinancialInstitution"], [ram, "BICID"])?.text(),
    undefined,
    ibanId ? "cii-iban-id" : "cii-proprietary-id",
  );
  return {
    syntax: "CII",
    format: profileName === "XRechnung" ? "XRechnung" : hybrid ? "ZUGFeRD" : "CII",
    documentType: doc?.one(ram, "TypeCode")?.text() === "381" ? "CREDIT_NOTE" : "INVOICE",
    profileId,
    profileName,
    number: doc?.one(ram, "ID")?.text() ?? "",
    issueDate: ciiDate(doc?.path([ram, "IssueDateTime"], [udt, "DateTimeString"])) ?? "",
    currency,
    ...def({
      buyerReference: ag?.one(ram, "BuyerReference")?.text(),
      orderReference: ag?.path([ram, "BuyerOrderReferencedDocument"], [ram, "IssuerAssignedID"])?.text(),
    }),
    seller: ciiParty(ag?.one(ram, "SellerTradeParty")),
    buyer: ciiParty(ag?.one(ram, "BuyerTradeParty")),
    lines,
    taxes: (st?.all(ram, "ApplicableTradeTax") ?? []).map((t) =>
      def({
        category: parseVatCategory(t.one(ram, "CategoryCode")?.text()),
        rate: num(t.one(ram, "RateApplicablePercent")),
        taxableAmount: dec(t.one(ram, "BasisAmount")),
        taxAmount: dec(t.one(ram, "CalculatedAmount")),
        exemptionReason: t.one(ram, "ExemptionReason")?.text() ?? t.one(ram, "ExemptionReasonCode")?.text(),
      }),
    ),
    totals: {
      lineTotal: dec(sum?.one(ram, "LineTotalAmount")),
      taxExclusive: dec(sum?.one(ram, "TaxBasisTotalAmount")),
      taxTotal: (() => { if (taxTotal.length === 0) return 0; const el = taxTotal.find((t) => t.attr("currencyID") === currency) ?? (taxTotal.length === 1 && !taxTotal[0]?.attr("currencyID") ? taxTotal[0] : undefined); return el ? dec(el) : Number.NaN; })(),
      ...def({
        taxTotalAccountingCurrency: taxAccountingCurrency !== currency ? (accountingTax ? num(accountingTax) : undefined) : undefined,
        taxAccountingCurrency: taxAccountingCurrency !== currency ? taxAccountingCurrency : undefined,
      }),
      taxInclusive: dec(sum?.one(ram, "GrandTotalAmount")),
      prepaid: optDec(sum?.one(ram, "TotalPrepaidAmount")),
      rounding: optDec(sum?.one(ram, "RoundingAmount")),
      payable: dec(sum?.one(ram, "DuePayableAmount")),
    },
    payment: def({
      iban: account?.iban,
      account,
      bic: account?.bic,
      accountCount: means.length || undefined,
      dueDate: ciiDate(terms?.path([ram, "DueDateDateTime"], [udt, "DateTimeString"])),
      payeeName: st?.path([ram, "PayeeTradeParty"], [ram, "Name"])?.text(),
      reference: st?.one(ram, "PaymentReference")?.text(),
      termsNote: terms?.one(ram, "Description")?.text(),
    }),
    notes: (doc?.all(ram, "IncludedNote") ?? []).map((n) => n.one(ram, "Content")?.text() ?? "").filter(Boolean),
  };
}

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  processEntities: false,
  parseTagValue: false,
  parseAttributeValue: false,
  trimValues: true,
});

/** Well-formedness → DTD policy → namespace-identified root → presentation mapping. */
export function parseInvoiceXml(xml: string, isHybridContainer = false): UnifiedInvoice {
  assertNoDoctypeInProlog(xml);
  const valid = XMLValidator.validate(xml);
  if (valid !== true) throw new XmlParseError("XML_MALFORMED", `Das XML ist nicht wohlgeformt (Zeile ${valid.err.line}): ${valid.err.msg}`);
  const tree = parser.parse(xml) as Raw;
  const rootKey = Object.keys(tree).find((k) => !k.startsWith("?") && !k.startsWith("#"));
  if (!rootKey) throw new XmlParseError("XML_UNKNOWN_DOCUMENT", "Kein Wurzelelement gefunden.");
  const root = El.of(tree[rootKey], new Map());
  const i = rootKey.indexOf(":");
  const local = i < 0 ? rootKey : rootKey.slice(i + 1);
  const ns = root.ns.get(i < 0 ? "" : rootKey.slice(0, i));
  if (ns === NS.ublInvoice && local === "Invoice") return mapUbl(root, false);
  if (ns === NS.ublCreditNote && local === "CreditNote") return mapUbl(root, true);
  if (ns === NS.cii && local === "CrossIndustryInvoice") return mapCii(root, isHybridContainer);
  throw new XmlParseError("XML_UNKNOWN_DOCUMENT", "Das XML ist keine UBL- oder CII-Rechnung (Namespace nicht erkannt).");
}
