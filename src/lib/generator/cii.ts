import { escapeXmlText } from "./xml-text";
import { normalizeIban } from "@/lib/iban/iban";
import { calculateDocumentTotals, formatAmount, formatUnitPrice, lineNet, taxForLine } from "./calculator";
import { effectiveDeliveryDate, type GeneratorDraft, type GeneratorParty } from "./model";
import { GeneratorValidationError, validateGeneratorDraft } from "./xrechnung";

/** BT-24 for the ZUGFeRD 2.x / Factur-X EN 16931 (COMFORT) profile. */
export const CII_EN16931_GUIDELINE = "urn:cen.eu:en16931:2017";

const esc = escapeXmlText;
const d102 = (iso: string) => iso.replace(/-/g, "");
const amt = formatAmount;

function partyXml(party: GeneratorParty, seller: boolean): string {
  const country = seller ? "DE" : party.countryCode;
  const contactName = party.contactName.trim();
  // BR-CO-26: without a VAT ID the seller needs an identifier; the tax number (BT-32) is mirrored as BT-29 like the UBL serializer.
  const id = seller && !party.vatId.trim() && party.taxNumber.trim() ? `<ram:ID>${esc(party.taxNumber.trim())}</ram:ID>` : "";
  const contact = contactName || party.phone.trim() || party.email.trim() ? `<ram:DefinedTradeContact>${contactName ? `<ram:PersonName>${esc(contactName)}</ram:PersonName>` : ""}${party.phone.trim() ? `<ram:TelephoneUniversalCommunication><ram:CompleteNumber>${esc(party.phone.trim())}</ram:CompleteNumber></ram:TelephoneUniversalCommunication>` : ""}${party.email.trim() ? `<ram:EmailURIUniversalCommunication><ram:URIID>${esc(party.email.trim())}</ram:URIID></ram:EmailURIUniversalCommunication>` : ""}</ram:DefinedTradeContact>` : "";
  const address = `<ram:PostalTradeAddress><ram:PostcodeCode>${esc(party.postalCode.trim())}</ram:PostcodeCode><ram:LineOne>${esc(party.street.trim())}</ram:LineOne><ram:CityName>${esc(party.city.trim())}</ram:CityName><ram:CountryID>${country}</ram:CountryID></ram:PostalTradeAddress>`;
  const uri = party.email.trim() ? `<ram:URIUniversalCommunication><ram:URIID schemeID="EM">${esc(party.email.trim())}</ram:URIID></ram:URIUniversalCommunication>` : "";
  const vat = party.vatId.trim() ? `<ram:SpecifiedTaxRegistration><ram:ID schemeID="VA">${esc(party.vatId.trim())}</ram:ID></ram:SpecifiedTaxRegistration>` : "";
  const fc = seller && party.taxNumber.trim() ? `<ram:SpecifiedTaxRegistration><ram:ID schemeID="FC">${esc(party.taxNumber.trim())}</ram:ID></ram:SpecifiedTaxRegistration>` : "";
  return `${id}<ram:Name>${esc(party.name.trim())}</ram:Name>${seller ? contact : ""}${address}${uri}${vat}${fc}`;
}

/** Serializes the supported invoice (380) / commercial credit note (381) to UN/CEFACT CII D16B, EN 16931 profile. */
export function serializeCii(draft: GeneratorDraft): string {
  const issues = validateGeneratorDraft({ ...draft, format: "zugferd" });
  if (issues.length > 0) throw new GeneratorValidationError(issues);
  const creditNote = draft.documentType === "381";
  const totals = calculateDocumentTotals(draft.lines, draft.taxMode);
  const lines = draft.lines.map((line, index) => {
    const tax = taxForLine(line, draft.taxMode);
    return `<ram:IncludedSupplyChainTradeLineItem><ram:AssociatedDocumentLineDocument><ram:LineID>${index + 1}</ram:LineID></ram:AssociatedDocumentLineDocument><ram:SpecifiedTradeProduct><ram:Name>${esc(line.description.trim())}</ram:Name></ram:SpecifiedTradeProduct><ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice><ram:ChargeAmount>${formatUnitPrice(line.unitNetPrice)}</ram:ChargeAmount></ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement><ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="${line.unitCode}">${String(line.quantity)}</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery><ram:SpecifiedLineTradeSettlement><ram:ApplicableTradeTax><ram:TypeCode>VAT</ram:TypeCode><ram:CategoryCode>${tax.category}</ram:CategoryCode><ram:RateApplicablePercent>${tax.rate}</ram:RateApplicablePercent></ram:ApplicableTradeTax><ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>${amt(lineNet(line.quantity, line.unitNetPrice))}</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation></ram:SpecifiedLineTradeSettlement></ram:IncludedSupplyChainTradeLineItem>`;
  }).join("");
  const taxes = totals.subtotals.map((s) => `<ram:ApplicableTradeTax><ram:CalculatedAmount>${amt(s.taxAmount)}</ram:CalculatedAmount><ram:TypeCode>VAT</ram:TypeCode>${s.reason ? `<ram:ExemptionReason>${esc(s.reason)}</ram:ExemptionReason>` : ""}<ram:BasisAmount>${amt(s.taxableAmount)}</ram:BasisAmount><ram:CategoryCode>${s.category}</ram:CategoryCode>${s.reasonCode ? `<ram:ExemptionReasonCode>${s.reasonCode}</ram:ExemptionReasonCode>` : ""}<ram:RateApplicablePercent>${s.rate}</ram:RateApplicablePercent></ram:ApplicableTradeTax>`).join("");
  const note = draft.note.trim() ? `<ram:IncludedNote><ram:Content>${esc(draft.note.trim())}</ram:Content></ram:IncludedNote>` : "";
  const buyerRef = draft.buyerReference.trim() ? `<ram:BuyerReference>${esc(draft.buyerReference.trim())}</ram:BuyerReference>` : "";
  const order = draft.orderReference.trim() ? `<ram:BuyerOrderReferencedDocument><ram:IssuerAssignedID>${esc(draft.orderReference.trim())}</ram:IssuerAssignedID></ram:BuyerOrderReferencedDocument>` : "";
  // BR-IC-12 needs the deliver-to country for K; the buyer address is the delivery address in this scope.
  const deliveryDate = effectiveDeliveryDate(draft);
  const shipToParty = draft.taxMode === "intraCommunity" ? `<ram:ShipToTradeParty><ram:PostalTradeAddress><ram:PostcodeCode>${esc(draft.buyer.postalCode.trim())}</ram:PostcodeCode><ram:LineOne>${esc(draft.buyer.street.trim())}</ram:LineOne><ram:CityName>${esc(draft.buyer.city.trim())}</ram:CityName><ram:CountryID>${draft.buyer.countryCode}</ram:CountryID></ram:PostalTradeAddress></ram:ShipToTradeParty>` : "";
  const shipTo = deliveryDate ? `${shipToParty}<ram:ActualDeliverySupplyChainEvent><ram:OccurrenceDateTime><udt:DateTimeString format="102">${d102(deliveryDate)}</udt:DateTimeString></ram:OccurrenceDateTime></ram:ActualDeliverySupplyChainEvent>` : "";
  const terms = !creditNote && draft.dueDate
    ? `<ram:SpecifiedTradePaymentTerms><ram:DueDateDateTime><udt:DateTimeString format="102">${d102(draft.dueDate)}</udt:DateTimeString></ram:DueDateDateTime></ram:SpecifiedTradePaymentTerms>`
    : `<ram:SpecifiedTradePaymentTerms><ram:Description>Rechnungskorrektur zur Rechnung ${esc(draft.precedingInvoiceNumber.trim())}</ram:Description></ram:SpecifiedTradePaymentTerms>`;
  const preceding = creditNote ? `<ram:InvoiceReferencedDocument><ram:IssuerAssignedID>${esc(draft.precedingInvoiceNumber.trim())}</ram:IssuerAssignedID>${draft.precedingInvoiceDate ? `<ram:FormattedIssueDateTime><qdt:DateTimeString format="102">${d102(draft.precedingInvoiceDate)}</qdt:DateTimeString></ram:FormattedIssueDateTime>` : ""}</ram:InvoiceReferencedDocument>` : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:qdt="urn:un:unece:uncefact:data:standard:QualifiedDataType:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100"><rsm:ExchangedDocumentContext><ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>${CII_EN16931_GUIDELINE}</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter></rsm:ExchangedDocumentContext><rsm:ExchangedDocument><ram:ID>${esc(draft.invoiceNumber.trim())}</ram:ID><ram:TypeCode>${draft.documentType}</ram:TypeCode><ram:IssueDateTime><udt:DateTimeString format="102">${d102(draft.issueDate)}</udt:DateTimeString></ram:IssueDateTime>${note}</rsm:ExchangedDocument><rsm:SupplyChainTradeTransaction>${lines}<ram:ApplicableHeaderTradeAgreement>${buyerRef}<ram:SellerTradeParty>${partyXml(draft.seller, true)}</ram:SellerTradeParty><ram:BuyerTradeParty>${partyXml(draft.buyer, false)}</ram:BuyerTradeParty>${order}</ram:ApplicableHeaderTradeAgreement><ram:ApplicableHeaderTradeDelivery>${shipTo}</ram:ApplicableHeaderTradeDelivery><ram:ApplicableHeaderTradeSettlement><ram:PaymentReference>${esc(draft.paymentReference.trim() || draft.invoiceNumber.trim())}</ram:PaymentReference><ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode><ram:SpecifiedTradeSettlementPaymentMeans><ram:TypeCode>58</ram:TypeCode><ram:PayeePartyCreditorFinancialAccount><ram:IBANID>${normalizeIban(draft.iban)}</ram:IBANID></ram:PayeePartyCreditorFinancialAccount></ram:SpecifiedTradeSettlementPaymentMeans>${taxes}${terms}<ram:SpecifiedTradeSettlementHeaderMonetarySummation><ram:LineTotalAmount>${amt(totals.lineTotal)}</ram:LineTotalAmount><ram:TaxBasisTotalAmount>${amt(totals.lineTotal)}</ram:TaxBasisTotalAmount><ram:TaxTotalAmount currencyID="EUR">${amt(totals.taxTotal)}</ram:TaxTotalAmount><ram:GrandTotalAmount>${amt(totals.taxInclusive)}</ram:GrandTotalAmount><ram:DuePayableAmount>${amt(totals.payable)}</ram:DuePayableAmount></ram:SpecifiedTradeSettlementHeaderMonetarySummation>${preceding}</ram:ApplicableHeaderTradeSettlement></rsm:SupplyChainTradeTransaction></rsm:CrossIndustryInvoice>`;
}
