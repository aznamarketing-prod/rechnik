import { describe, expect, it } from "vitest";
import { parseInvoiceXml, XmlParseError } from "@/lib/parser/xml-parser";
import { validateInvoice } from "@/lib/validator/rules";

const ubl = (extra = "", rounding = "0.00", payable = "119.00") => `<?xml version="1.0" encoding="UTF-8"?>
<ubl:Invoice xmlns:ubl="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:x="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:b="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
<b:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0</b:CustomizationID>
<b:ID>RE-001</b:ID><b:IssueDate>2026-11-01</b:IssueDate><b:DocumentCurrencyCode>EUR</b:DocumentCurrencyCode>${extra}
<x:AccountingSupplierParty><x:Party><x:PartyName><b:Name>Müller &amp; Sohn</b:Name></x:PartyName><x:PostalAddress><x:Country><b:IdentificationCode>DE</b:IdentificationCode></x:Country></x:PostalAddress></x:Party></x:AccountingSupplierParty>
<x:AccountingCustomerParty><x:Party><x:PartyName><b:Name>Kunde</b:Name></x:PartyName></x:Party></x:AccountingCustomerParty>
<x:PaymentMeans><x:PayeeFinancialAccount><b:ID>DE02120300000000202051</b:ID></x:PayeeFinancialAccount></x:PaymentMeans>
<x:TaxTotal><b:TaxAmount currencyID="EUR">19.00</b:TaxAmount></x:TaxTotal>
<x:LegalMonetaryTotal><b:LineExtensionAmount>100.00</b:LineExtensionAmount><b:TaxExclusiveAmount>100.00</b:TaxExclusiveAmount><b:TaxInclusiveAmount>119.00</b:TaxInclusiveAmount><b:PayableRoundingAmount>${rounding}</b:PayableRoundingAmount><b:PayableAmount>${payable}</b:PayableAmount></x:LegalMonetaryTotal>
<x:InvoiceLine><b:ID>1</b:ID><b:InvoicedQuantity unitCode="HUR">2</b:InvoicedQuantity><b:LineExtensionAmount>100.00</b:LineExtensionAmount><x:Item><b:Name>Beratung</b:Name></x:Item><x:Price><b:PriceAmount>50</b:PriceAmount></x:Price></x:InvoiceLine>
</ubl:Invoice>`;

const ciiLine = `<ram:IncludedSupplyChainTradeLineItem>
<ram:AssociatedDocumentLineDocument><ram:LineID>1</ram:LineID></ram:AssociatedDocumentLineDocument>
<ram:SpecifiedTradeProduct><ram:Name>Beratung</ram:Name></ram:SpecifiedTradeProduct>
<ram:SpecifiedLineTradeAgreement><ram:NetPriceProductTradePrice><ram:ChargeAmount>100</ram:ChargeAmount><ram:BasisQuantity>1</ram:BasisQuantity></ram:NetPriceProductTradePrice></ram:SpecifiedLineTradeAgreement>
<ram:SpecifiedLineTradeDelivery><ram:BilledQuantity unitCode="HUR">2</ram:BilledQuantity></ram:SpecifiedLineTradeDelivery>
<ram:SpecifiedLineTradeSettlement><ram:ApplicableTradeTax><ram:CategoryCode>S</ram:CategoryCode><ram:RateApplicablePercent>19</ram:RateApplicablePercent></ram:ApplicableTradeTax>
<ram:SpecifiedTradeAllowanceCharge><ram:ChargeIndicator><udt:Indicator>true</udt:Indicator></ram:ChargeIndicator><ram:ActualAmount>10</ram:ActualAmount></ram:SpecifiedTradeAllowanceCharge>
<ram:SpecifiedTradeAllowanceCharge><ram:ChargeIndicator><udt:Indicator>false</udt:Indicator></ram:ChargeIndicator><ram:ActualAmount>20</ram:ActualAmount></ram:SpecifiedTradeAllowanceCharge>
<ram:SpecifiedTradeSettlementLineMonetarySummation><ram:LineTotalAmount>190</ram:LineTotalAmount></ram:SpecifiedTradeSettlementLineMonetarySummation></ram:SpecifiedLineTradeSettlement>
</ram:IncludedSupplyChainTradeLineItem>`;

const cii = (agreement = "", settlement = "", line = "") => `<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100">
<rsm:ExchangedDocumentContext><ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>urn:factur-x.eu:1p0:en16931</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter></rsm:ExchangedDocumentContext>
<rsm:ExchangedDocument><ram:ID>7</ram:ID><ram:TypeCode>380</ram:TypeCode><ram:IssueDateTime><udt:DateTimeString format="102">20261105</udt:DateTimeString></ram:IssueDateTime></rsm:ExchangedDocument>
<rsm:SupplyChainTradeTransaction>${line}<ram:ApplicableHeaderTradeAgreement><ram:SellerTradeParty><ram:Name>Verkäufer GmbH</ram:Name></ram:SellerTradeParty><ram:BuyerTradeParty><ram:Name>Kunde GmbH</ram:Name></ram:BuyerTradeParty>${agreement}</ram:ApplicableHeaderTradeAgreement>
<ram:ApplicableHeaderTradeSettlement><ram:InvoiceCurrencyCode>EUR</ram:InvoiceCurrencyCode>${settlement}<ram:SpecifiedTradeSettlementHeaderMonetarySummation><ram:LineTotalAmount>190</ram:LineTotalAmount><ram:TaxBasisTotalAmount>190</ram:TaxBasisTotalAmount><ram:TaxTotalAmount currencyID="EUR">36.10</ram:TaxTotalAmount><ram:GrandTotalAmount>226.10</ram:GrandTotalAmount><ram:DuePayableAmount>226.10</ram:DuePayableAmount></ram:SpecifiedTradeSettlementHeaderMonetarySummation></ram:ApplicableHeaderTradeSettlement>
</rsm:SupplyChainTradeTransaction></rsm:CrossIndustryInvoice>`;

const rule = (xml: string, id: string) =>
  validateInvoice(parseInvoiceXml(xml)).results.find((r) => r.ruleId === id || r.relatedRule === id);

describe("XML parser", () => {
  it("maps UBL with arbitrary prefixes and decodes entities", () => {
    const inv = parseInvoiceXml(ubl());
    expect(inv.profileName).toBe("XRechnung");
    expect(inv.seller.name).toBe("Müller & Sohn");
    expect(inv.payment.iban).toBe("DE02120300000000202051");
    expect(inv.payment.account).toMatchObject({ identifier: "DE02120300000000202051", classification: "valid-iban", source: "ubl-account-id" });
    expect(inv.totals.payable).toBe(119);
  });

  const CBC = "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2";
  const withSellerName = (nameXml: string) => ubl().replace("<b:Name>Müller &amp; Sohn</b:Name>", nameXml);

  it("matches a child that declares its own default namespace", () => {
    expect(parseInvoiceXml(withSellerName(`<Name xmlns="${CBC}">Lokal GmbH</Name>`)).seller.name).toBe("Lokal GmbH");
  });

  it("matches a child that binds a new prefix on itself", () => {
    expect(parseInvoiceXml(withSellerName(`<z:Name xmlns:z="${CBC}">Präfix GmbH</z:Name>`)).seller.name).toBe("Präfix GmbH");
  });

  it("ignores a same-named sibling that rebinds the prefix to another namespace", () => {
    const xml = withSellerName(`<b:Name xmlns:b="urn:example:other">Köder</b:Name><b:Name>Echt GmbH</b:Name>`);
    expect(parseInvoiceXml(xml).seller.name).toBe("Echt GmbH");
  });

  it("rejects DOCTYPE and unknown namespaces", () => {
    expect(() => parseInvoiceXml('<!DOCTYPE x><Invoice/>')).toThrow(XmlParseError);
    expect(() => parseInvoiceXml('<Invoice xmlns="urn:other"/>')).toThrow(/Namespace/);
  });

  it("maps CII with date format 102 and profile", () => {
    const inv = parseInvoiceXml(`<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100" xmlns:udt="urn:un:unece:uncefact:data:standard:UnqualifiedDataType:100"><rsm:ExchangedDocumentContext><ram:GuidelineSpecifiedDocumentContextParameter><ram:ID>urn:factur-x.eu:1p0:basicwl</ram:ID></ram:GuidelineSpecifiedDocumentContextParameter></rsm:ExchangedDocumentContext><rsm:ExchangedDocument><ram:ID>7</ram:ID><ram:TypeCode>381</ram:TypeCode><ram:IssueDateTime><udt:DateTimeString format="102">20261105</udt:DateTimeString></ram:IssueDateTime></rsm:ExchangedDocument></rsm:CrossIndustryInvoice>`, true);
    expect(inv).toMatchObject({ syntax: "CII", format: "ZUGFeRD", profileName: "BASIC WL", documentType: "CREDIT_NOTE", issueDate: "2026-11-05" });
  });

  it("keeps UBL legal registration name BT-27 separate from trading name BT-28", () => {
    const inv = parseInvoiceXml(ubl().replace(
      "<x:Party><x:PartyName><b:Name>Müller &amp; Sohn</b:Name></x:PartyName>",
      "<x:Party><x:PartyLegalEntity><b:RegistrationName>Müller GmbH</b:RegistrationName></x:PartyLegalEntity><x:PartyName><b:Name>Müller Consulting</b:Name></x:PartyName>",
    ));
    expect(inv.seller.name).toBe("Müller GmbH");
    expect(inv.seller.legalRegistrationName).toBe("Müller GmbH");
    expect(inv.seller.tradingName).toBe("Müller Consulting");
  });

  it("keeps CII buyer reference BT-10 separate from order reference BT-13", () => {
    const inv = parseInvoiceXml(cii("<ram:BuyerReference>LEITWEG-999</ram:BuyerReference><ram:BuyerOrderReferencedDocument><ram:IssuerAssignedID>PO-12345</ram:IssuerAssignedID></ram:BuyerOrderReferencedDocument>"));
    expect(inv.buyerReference).toBe("LEITWEG-999");
    expect(inv.orderReference).toBe("PO-12345");
  });

  it("selects UBL tax totals in invoice and tax accounting currencies separately", () => {
    const inv = parseInvoiceXml(ubl().replace(
      "<x:TaxTotal><b:TaxAmount currencyID=\"EUR\">19.00</b:TaxAmount></x:TaxTotal>",
      "<b:TaxCurrencyCode>USD</b:TaxCurrencyCode><x:TaxTotal><b:TaxAmount currencyID=\"EUR\">19.00</b:TaxAmount></x:TaxTotal><x:TaxTotal><b:TaxAmount currencyID=\"USD\">20.50</b:TaxAmount></x:TaxTotal>",
    ));
    expect(inv.totals.taxTotal).toBe(19);
    expect(inv.totals.taxTotalAccountingCurrency).toBe(20.5);
    expect(inv.totals.taxAccountingCurrency).toBe("USD");
  });

  it("selects CII tax totals in invoice and tax accounting currencies separately", () => {
    const inv = parseInvoiceXml(cii("", "<ram:TaxBasisCurrencyCode>USD</ram:TaxBasisCurrencyCode>").replace(
      "<ram:TaxTotalAmount currencyID=\"EUR\">36.10</ram:TaxTotalAmount>",
      "<ram:TaxTotalAmount currencyID=\"EUR\">36.10</ram:TaxTotalAmount><ram:TaxTotalAmount currencyID=\"USD\">39.00</ram:TaxTotalAmount>",
    ));
    expect(inv.totals.taxTotal).toBe(36.1);
    expect(inv.totals.taxTotalAccountingCurrency).toBe(39);
    expect(inv.totals.taxAccountingCurrency).toBe("USD");
  });

  it("does not present a non-IBAN BT-84 account identifier as an IBAN", () => {
    const inv = parseInvoiceXml(ubl().replace("<b:ID>DE02120300000000202051</b:ID>", '<b:ID schemeID="ACCOUNT">12345</b:ID>'));
    expect(inv.payment.iban).toBeUndefined();
    expect(inv.payment.account).toMatchObject({ identifier: "12345", scheme: "ACCOUNT", classification: "other-account-identifier" });
  });

  it("maps UBL CreditNote and CreditedQuantity", () => {
    const credit = ubl()
      .replaceAll("urn:oasis:names:specification:ubl:schema:xsd:Invoice-2", "urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2")
      .replaceAll("ubl:Invoice", "ubl:CreditNote")
      .replaceAll("x:InvoiceLine", "x:CreditNoteLine")
      .replaceAll("b:InvoicedQuantity", "b:CreditedQuantity");
    const inv = parseInvoiceXml(credit);
    expect(inv.documentType).toBe("CREDIT_NOTE");
    expect(inv.lines[0]).toMatchObject({ quantity: 2, netAmount: 100 });
  });

  it("maps CII line charges and allowances", () => {
    const inv = parseInvoiceXml(cii("", "", ciiLine));
    expect(inv.lines[0]).toMatchObject({ netAmount: 190, lineCharges: 10, lineAllowances: 20 });
  });
});

describe("rules", () => {
  it("BR-CO-16 includes rounding amount BT-114", () => {
    expect(rule(ubl("", "0.01", "119.01"), "BR-CO-16")?.passed).toBe(true);
    expect(rule(ubl("", "0.00", "119.01"), "BR-CO-16")?.passed).toBe(false);
  });

  it("BR-DE-15 applies only to XRechnung", () => {
    expect(rule(ubl(), "BR-DE-15")?.passed).toBe(false);
    expect(rule(ubl("<b:BuyerReference>04011000-1234512345-06</b:BuyerReference>"), "BR-DE-15")?.passed).toBe(true);
    expect(rule(ubl("<b:BuyerReference>04011000-1234512345-06</b:BuyerReference>"), "BR-DE-15")?.message).toBe("Käuferreferenz (BT-10) vorhanden");
    expect(rule(ubl(), "BR-DE-15")?.message).toContain("fehlt oder ist leer");
    expect(rule(ubl().replace(/urn:cen[^<]*/, "urn:cen.eu:en16931:2017"), "BR-DE-15")).toBeUndefined();
  });

  it("BR-CO-10 compares BT-106 with sum of line amounts", () => {
    expect(rule(ubl(), "BR-CO-10")?.passed).toBe(true);
    expect(rule(ubl().replace("<b:LineExtensionAmount>100.00</b:LineExtensionAmount><b:TaxExclusive", "<b:LineExtensionAmount>90.00</b:LineExtensionAmount><b:TaxExclusive"), "BR-CO-10")?.passed).toBe(false);
  });

  it("PEPPOL-EN16931-R120 includes UBL line charges and allowances", () => {
    const adjusted = ubl().replace("<b:PriceAmount>50</b:PriceAmount>", "<b:PriceAmount>100</b:PriceAmount>").replace(
      "<b:LineExtensionAmount>100.00</b:LineExtensionAmount><x:Item>",
      "<b:LineExtensionAmount>190.00</b:LineExtensionAmount><x:AllowanceCharge><b:ChargeIndicator>true</b:ChargeIndicator><b:Amount>10</b:Amount></x:AllowanceCharge><x:AllowanceCharge><b:ChargeIndicator>false</b:ChargeIndicator><b:Amount>20</b:Amount></x:AllowanceCharge><x:Item>",
    );
    expect(rule(adjusted, "PEPPOL-EN16931-R120")?.passed).toBe(true);
    expect(rule(adjusted.replace("<b:LineExtensionAmount>190.00</b:LineExtensionAmount>", "<b:LineExtensionAmount>200.00</b:LineExtensionAmount>"), "PEPPOL-EN16931-R120")?.passed).toBe(false);
  });

  it("PEPPOL-EN16931-R120 includes CII line charges and allowances", () => {
    expect(rule(cii("", "", ciiLine), "PEPPOL-EN16931-R120")?.passed).toBe(true);
    expect(rule(cii("", "", ciiLine.replace("<ram:LineTotalAmount>190</ram:LineTotalAmount>", "<ram:LineTotalAmount>200</ram:LineTotalAmount>")), "PEPPOL-EN16931-R120")?.passed).toBe(false);
  });

  it("labels arithmetic heuristics with application IDs and official related rules", () => {
    const results = validateInvoice(parseInvoiceXml(ubl())).results;
    expect(results.find((r) => r.ruleId === "ERW-PRECHECK-LINE-SUM")?.relatedRule).toBe("BR-CO-10");
    expect(results.find((r) => r.ruleId === "ERW-PRECHECK-VAT-SUM")?.relatedRule).toBe("BR-CO-15");
    expect(results.find((r) => r.ruleId === "ERW-PRECHECK-PAYABLE")?.relatedRule).toBe("BR-CO-16");
  });
});

describe("missing or malformed required totals", () => {
  it("reads a missing PayableAmount (BT-115) as not evaluable, never as 0,00", () => {
    const inv = parseInvoiceXml(ubl().replace(/<b:PayableAmount>[^<]*<\/b:PayableAmount>/, ""));
    expect(Number.isNaN(inv.totals.payable)).toBe(true);
    const payable = rule(ubl().replace(/<b:PayableAmount>[^<]*<\/b:PayableAmount>/, ""), "BR-CO-16");
    expect(payable?.passed).toBe(false);
    expect(payable?.message).toContain("Prüfung nicht möglich");
  });

  it("reads a malformed TaxInclusiveAmount (BT-112) 'abc' as not evaluable", () => {
    const xml = ubl().replace("<b:TaxInclusiveAmount>119.00</b:TaxInclusiveAmount>", "<b:TaxInclusiveAmount>abc</b:TaxInclusiveAmount>");
    expect(Number.isNaN(parseInvoiceXml(xml).totals.taxInclusive)).toBe(true);
    expect(rule(xml, "BR-CO-15")?.passed).toBe(false);
  });

  it("keeps an absent PrepaidAmount (BT-113) at 0 so a complete invoice still passes", () => {
    const inv = parseInvoiceXml(ubl());
    expect(inv.totals.prepaid).toBe(0);
    expect(rule(ubl(), "BR-CO-16")?.passed).toBe(true);
  });
});
