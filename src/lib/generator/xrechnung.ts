import { escapeXmlText } from "./xml-text";
import { checkIban, normalizeIban } from "@/lib/iban/iban";
import { calculateDocumentTotals, formatAmount, formatUnitPrice, lineNet, taxForLine } from "./calculator";
import { EU_COUNTRY_CODES, effectiveDeliveryDate, PEPPOL_ENDPOINT_SCHEMES, type GeneratorDraft, type GeneratorEndpoint, type GeneratorParty } from "./model";

export { INTRA_COMMUNITY_EXEMPTION, REVERSE_CHARGE_EXEMPTION, SMALL_BUSINESS_EXEMPTION } from "./calculator";

export const XRECHNUNG_CUSTOMIZATION_ID = "urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0";
export const XRECHNUNG_PROFILE_ID = "urn:fdc:peppol.eu:2017:poacc:billing:01:1.0";
export const PEPPOL_CUSTOMIZATION_ID = "urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0";

export class GeneratorValidationError extends Error {
  constructor(readonly issues: string[]) {
    super(issues.join(" "));
    this.name = "GeneratorValidationError";
  }
}

const escapeXml = escapeXmlText;
const money = formatAmount;
const decimal = (value: number) => String(value);
const validDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const validEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

function validateParty(party: GeneratorParty, label: string, seller: boolean, issues: string[]) {
  if (!party.name.trim()) issues.push(`${label}: Name fehlt.`);
  if (!party.street.trim()) issues.push(`${label}: Straße fehlt.`);
  if (!party.postalCode.trim()) issues.push(`${label}: Postleitzahl fehlt.`);
  if (!party.city.trim()) issues.push(`${label}: Ort fehlt.`);
  if (!validEmail(party.email.trim())) issues.push(`${label}: gültige E-Mail-Adresse als elektronische Adresse fehlt.`);
  if (seller && !party.phone.trim()) issues.push("Verkäufer: Telefonnummer (BT-42) ist erforderlich.");
  if (seller && !party.vatId.trim() && !party.taxNumber.trim()) issues.push("Verkäufer: USt-IdNr. oder Steuernummer ist erforderlich.");
}

function validateEndpoint(endpoint: GeneratorEndpoint, label: string, issues: string[]) {
  const id = endpoint.id.trim();
  if (!(PEPPOL_ENDPOINT_SCHEMES as readonly string[]).includes(endpoint.scheme)) { issues.push(`${label}: Schema der elektronischen Adresse wird nicht unterstützt.`); return; }
  if (!id) { issues.push(`${label}: elektronische Peppol-Adresse (${label === "Verkäufer" ? "BT-34" : "BT-49"}) fehlt.`); return; }
  if (endpoint.scheme === "9930" && !/^DE\d{9}$/.test(id)) issues.push(`${label}: Schema 9930 erwartet eine deutsche USt-IdNr. (DE + 9 Ziffern).`);
  if (endpoint.scheme === "9957" && !/^FR[0-9A-Z]{2}\d{9}$/.test(id)) issues.push(`${label}: Schema 9957 erwartet eine französische USt-IdNr.`);
  if (endpoint.scheme === "0088" && !/^\d{13}$/.test(id)) issues.push(`${label}: Schema 0088 erwartet eine 13-stellige GLN.`);
  if (endpoint.scheme === "0208" && !/^\d{10}$/.test(id)) issues.push(`${label}: Schema 0208 erwartet eine 10-stellige belgische Unternehmensnummer.`);
  if (endpoint.scheme === "0204" && !/^[0-9]{2,12}(-[0-9A-Za-z]{1,30})?-[0-9]{2}$/.test(id)) issues.push(`${label}: Schema 0204 erwartet eine Leitweg-ID.`);
}

export function validateGeneratorDraft(draft: GeneratorDraft): string[] {
  const issues: string[] = [];
  const creditNote = draft.documentType === "381";
  if (!draft.invoiceNumber.trim()) issues.push(creditNote ? "Nummer der Rechnungskorrektur fehlt." : "Rechnungsnummer fehlt.");
  if (!validDate(draft.issueDate)) issues.push("Ausstellungsdatum fehlt oder ist ungültig.");
  if (!creditNote && !validDate(draft.dueDate)) issues.push("Fälligkeitsdatum fehlt oder ist ungültig.");
  if (creditNote && !draft.precedingInvoiceNumber.trim()) issues.push("Nummer der ursprünglichen Rechnung (BT-25) ist bei einer Rechnungskorrektur erforderlich.");
  if (creditNote && draft.precedingInvoiceDate && !validDate(draft.precedingInvoiceDate)) issues.push("Datum der ursprünglichen Rechnung (BT-26) ist ungültig.");
  if (draft.deliveryDateMode === "specific" && !validDate(draft.deliveryDate)) issues.push("Liefer-/Leistungsdatum (BT-72) fehlt oder ist ungültig.");

  const domesticBuyer = draft.buyer.countryCode === "DE";
  if (draft.format === "peppol") {
    if (domesticBuyer && !draft.buyerReference.trim()) issues.push("Käuferreferenz (BT-10) fehlt: Bei Peppol-Rechnungen zwischen zwei deutschen Unternehmen ist sie Pflicht (Regel DE-R-015).");
    if (!domesticBuyer && !draft.buyerReference.trim() && !draft.orderReference.trim()) issues.push("Bei Peppol ist Käuferreferenz (BT-10) oder Bestellreferenz (BT-13) erforderlich.");
    validateEndpoint(draft.sellerEndpoint, "Verkäufer", issues);
    validateEndpoint(draft.buyerEndpoint, "Käufer", issues);
  } else if (draft.format === "xrechnung" && !draft.buyerReference.trim()) issues.push("Käuferreferenz (BT-10) fehlt; bei B2G hier die Leitweg-ID eintragen.");
  if (draft.format === "xrechnung" && !draft.seller.contactName.trim()) issues.push("Verkäufer: Kontaktperson oder Kontaktstelle (BT-41) ist für XRechnung erforderlich (BR-DE-5).");
  validateParty(draft.seller, "Verkäufer", true, issues);
  validateParty(draft.buyer, "Käufer", false, issues);

  const crossBorderMode = draft.taxMode === "reverseCharge" || draft.taxMode === "intraCommunity";
  if (!domesticBuyer && !crossBorderMode) issues.push("Für Käufer außerhalb Deutschlands unterstützt Rechnik nur Reverse Charge und steuerfreie innergemeinschaftliche Lieferung. Wählen Sie eine davon nur, wenn deren Voraussetzungen für Ihren Umsatz erfüllt sind; andernfalls nutzen Sie bitte ein geeignetes Rechnungsprogramm oder fragen Ihre Steuerberatung.");
  if (crossBorderMode) {
    const expectedPrefix = draft.buyer.countryCode === "GR" ? "EL" : draft.buyer.countryCode;
    const buyerVat = draft.buyer.vatId.trim().toUpperCase();
    if (!buyerVat) issues.push("Käufer: USt-IdNr. (BT-48) ist bei Reverse Charge und innergemeinschaftlicher Lieferung erforderlich.");
    else if (!buyerVat.startsWith(expectedPrefix) || !/^[A-Z]{2}[A-Z0-9]{8,12}$/.test(buyerVat)) issues.push(`Käufer: USt-IdNr. muss zum ausgewählten Land passen (${expectedPrefix}…).`);
  }
  if (draft.taxMode === "intraCommunity") {
    if (domesticBuyer || !(EU_COUNTRY_CODES as readonly string[]).includes(draft.buyer.countryCode)) issues.push("Innergemeinschaftliche Lieferung: Käuferland muss ein anderes EU-Land als Deutschland sein.");
    if (!validDate(effectiveDeliveryDate(draft))) issues.push("Lieferdatum (BT-72) ist bei einer innergemeinschaftlichen Lieferung erforderlich (BR-IC-11).");
  }

  if (draft.lines.length === 0) issues.push("Mindestens eine Rechnungsposition ist erforderlich.");
  draft.lines.forEach((line, index) => {
    if (!line.description.trim()) issues.push(`Position ${index + 1}: Bezeichnung fehlt.`);
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) issues.push(`Position ${index + 1}: Menge muss größer als 0 sein.`);
    if (!Number.isFinite(line.unitNetPrice) || line.unitNetPrice < 0) issues.push(`Position ${index + 1}: Nettopreis muss 0 oder größer sein.`);
    if (line.taxRate !== undefined && line.taxRate !== 19 && line.taxRate !== 7) issues.push(`Position ${index + 1}: Nur 19 % oder 7 % können positionsweise gemischt werden.`);
  });
  if (!checkIban(normalizeIban(draft.iban)).valid) issues.push("Die IBAN ist formal ungültig (Länge, Aufbau oder Prüfziffer).");
  return issues;
}

export function calculateGeneratorTotals(draft: GeneratorDraft) {
  return calculateDocumentTotals(draft.lines, draft.taxMode);
}

function partyXml(party: GeneratorParty, seller: boolean, endpoint?: GeneratorEndpoint): string {
  // BT-31/BT-48 (USt-IdNr.) use VAT; BT-32 (Steuernummer) uses FC. Both seller IDs may coexist.
  const taxScheme = seller
    ? `${party.vatId.trim() ? `<cac:PartyTaxScheme><cbc:CompanyID>${escapeXml(party.vatId.trim())}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : ""}${party.taxNumber.trim() ? `<cac:PartyTaxScheme><cbc:CompanyID>${escapeXml(party.taxNumber.trim())}</cbc:CompanyID><cac:TaxScheme><cbc:ID>FC</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : ""}`
    : party.vatId.trim() ? `<cac:PartyTaxScheme><cbc:CompanyID>${escapeXml(party.vatId.trim())}</cbc:CompanyID><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:PartyTaxScheme>` : "";
  const contactName = party.contactName.trim();
  const sellerIdentifier = seller && !party.vatId.trim() ? `<cac:PartyIdentification><cbc:ID>${escapeXml(party.taxNumber.trim())}</cbc:ID></cac:PartyIdentification>` : "";
  const telephone = party.phone.trim() ? `<cbc:Telephone>${escapeXml(party.phone.trim())}</cbc:Telephone>` : "";
  const email = party.email.trim() ? `<cbc:ElectronicMail>${escapeXml(party.email.trim())}</cbc:ElectronicMail>` : "";
  const contact = contactName || telephone || email ? `<cac:Contact>${contactName ? `<cbc:Name>${escapeXml(contactName)}</cbc:Name>` : ""}${telephone}${email}</cac:Contact>` : "";
  const country = seller ? "DE" : party.countryCode;
  return `<cac:Party>${endpoint ? `<cbc:EndpointID schemeID="${endpoint.scheme}">${escapeXml(endpoint.id.trim())}</cbc:EndpointID>` : `<cbc:EndpointID schemeID="EM">${escapeXml(party.email.trim())}</cbc:EndpointID>`}${sellerIdentifier}<cac:PostalAddress><cbc:StreetName>${escapeXml(party.street.trim())}</cbc:StreetName><cbc:CityName>${escapeXml(party.city.trim())}</cbc:CityName><cbc:PostalZone>${escapeXml(party.postalCode.trim())}</cbc:PostalZone><cac:Country><cbc:IdentificationCode>${country}</cbc:IdentificationCode></cac:Country></cac:PostalAddress>${taxScheme}<cac:PartyLegalEntity><cbc:RegistrationName>${escapeXml(party.name.trim())}</cbc:RegistrationName></cac:PartyLegalEntity>${contact}</cac:Party>`;
}

/** Serializes the supported invoice (380) or commercial credit note (381) to UBL 2.1. */
export function serializeXRechnung(draft: GeneratorDraft): string {
  const issues = validateGeneratorDraft(draft);
  if (issues.length > 0) throw new GeneratorValidationError(issues);
  const creditNote = draft.documentType === "381";
  const totals = calculateGeneratorTotals(draft);
  const lines = draft.lines.map((line, index) => {
    const net = lineNet(line.quantity, line.unitNetPrice);
    const tax = taxForLine(line, draft.taxMode);
    const tag = creditNote ? "CreditNoteLine" : "InvoiceLine";
    const quantityTag = creditNote ? "CreditedQuantity" : "InvoicedQuantity";
    return `<cac:${tag}><cbc:ID>${index + 1}</cbc:ID><cbc:${quantityTag} unitCode="${line.unitCode}">${decimal(line.quantity)}</cbc:${quantityTag}><cbc:LineExtensionAmount currencyID="EUR">${money(net)}</cbc:LineExtensionAmount><cac:Item><cbc:Name>${escapeXml(line.description.trim())}</cbc:Name><cac:ClassifiedTaxCategory><cbc:ID>${tax.category}</cbc:ID><cbc:Percent>${tax.rate}</cbc:Percent><cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:ClassifiedTaxCategory></cac:Item><cac:Price><cbc:PriceAmount currencyID="EUR">${formatUnitPrice(line.unitNetPrice)}</cbc:PriceAmount></cac:Price></cac:${tag}>`;
  }).join("");
  const taxSubtotals = totals.subtotals.map((subtotal) => `<cac:TaxSubtotal><cbc:TaxableAmount currencyID="EUR">${money(subtotal.taxableAmount)}</cbc:TaxableAmount><cbc:TaxAmount currencyID="EUR">${money(subtotal.taxAmount)}</cbc:TaxAmount><cac:TaxCategory><cbc:ID>${subtotal.category}</cbc:ID><cbc:Percent>${subtotal.rate}</cbc:Percent>${subtotal.reasonCode ? `<cbc:TaxExemptionReasonCode>${subtotal.reasonCode}</cbc:TaxExemptionReasonCode>` : ""}${subtotal.reason ? `<cbc:TaxExemptionReason>${escapeXml(subtotal.reason)}</cbc:TaxExemptionReason>` : ""}<cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal>`).join("");
  const orderReference = draft.orderReference.trim() ? `<cac:OrderReference><cbc:ID>${escapeXml(draft.orderReference.trim())}</cbc:ID></cac:OrderReference>` : "";
  const billingReference = creditNote ? `<cac:BillingReference><cac:InvoiceDocumentReference><cbc:ID>${escapeXml(draft.precedingInvoiceNumber.trim())}</cbc:ID>${draft.precedingInvoiceDate ? `<cbc:IssueDate>${draft.precedingInvoiceDate}</cbc:IssueDate>` : ""}</cac:InvoiceDocumentReference></cac:BillingReference>` : "";
  const peppol = draft.format === "peppol";
  const note = draft.note.trim() ? `<cbc:Note>${escapeXml(draft.note.trim())}</cbc:Note>` : "";
  const deliveryDate = effectiveDeliveryDate(draft);
  // BR-IC-12 needs the deliver-to country for K; other modes state only the date (services have no delivery address).
  const deliveryLocation = draft.taxMode === "intraCommunity" ? `<cac:DeliveryLocation><cac:Address><cbc:StreetName>${escapeXml(draft.buyer.street.trim())}</cbc:StreetName><cbc:CityName>${escapeXml(draft.buyer.city.trim())}</cbc:CityName><cbc:PostalZone>${escapeXml(draft.buyer.postalCode.trim())}</cbc:PostalZone><cac:Country><cbc:IdentificationCode>${draft.buyer.countryCode}</cbc:IdentificationCode></cac:Country></cac:Address></cac:DeliveryLocation>` : "";
  const delivery = deliveryDate ? `<cac:Delivery><cbc:ActualDeliveryDate>${deliveryDate}</cbc:ActualDeliveryDate>${deliveryLocation}</cac:Delivery>` : "";
  const root = creditNote ? "CreditNote" : "Invoice";
  const namespace = creditNote ? "CreditNote-2" : "Invoice-2";
  const typeAndDueDate = creditNote ? "<cbc:CreditNoteTypeCode>381</cbc:CreditNoteTypeCode>" : `<cbc:DueDate>${draft.dueDate}</cbc:DueDate><cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<${root} xmlns="urn:oasis:names:specification:ubl:schema:xsd:${namespace}" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"><cbc:CustomizationID>${peppol ? PEPPOL_CUSTOMIZATION_ID : XRECHNUNG_CUSTOMIZATION_ID}</cbc:CustomizationID><cbc:ProfileID>${XRECHNUNG_PROFILE_ID}</cbc:ProfileID><cbc:ID>${escapeXml(draft.invoiceNumber.trim())}</cbc:ID><cbc:IssueDate>${draft.issueDate}</cbc:IssueDate>${typeAndDueDate}${note}<cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>${draft.buyerReference.trim() ? `<cbc:BuyerReference>${escapeXml(draft.buyerReference.trim())}</cbc:BuyerReference>` : ""}${orderReference}${billingReference}<cac:AccountingSupplierParty>${partyXml(draft.seller, true, peppol ? draft.sellerEndpoint : undefined)}</cac:AccountingSupplierParty><cac:AccountingCustomerParty>${partyXml(draft.buyer, false, peppol ? draft.buyerEndpoint : undefined)}</cac:AccountingCustomerParty>${delivery}<cac:PaymentMeans><cbc:PaymentMeansCode>58</cbc:PaymentMeansCode><cbc:PaymentID>${escapeXml(draft.paymentReference.trim() || draft.invoiceNumber.trim())}</cbc:PaymentID><cac:PayeeFinancialAccount><cbc:ID>${normalizeIban(draft.iban)}</cbc:ID></cac:PayeeFinancialAccount></cac:PaymentMeans><cac:TaxTotal><cbc:TaxAmount currencyID="EUR">${money(totals.taxTotal)}</cbc:TaxAmount>${taxSubtotals}</cac:TaxTotal><cac:LegalMonetaryTotal><cbc:LineExtensionAmount currencyID="EUR">${money(totals.lineTotal)}</cbc:LineExtensionAmount><cbc:TaxExclusiveAmount currencyID="EUR">${money(totals.lineTotal)}</cbc:TaxExclusiveAmount><cbc:TaxInclusiveAmount currencyID="EUR">${money(totals.taxInclusive)}</cbc:TaxInclusiveAmount><cbc:PayableAmount currencyID="EUR">${money(totals.payable)}</cbc:PayableAmount></cac:LegalMonetaryTotal>${lines}</${root}>`;
}
