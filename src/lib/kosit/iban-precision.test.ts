import { describe, expect, it } from "vitest";
import { reconcileIbanPrecisionFindings } from "./engine";
import type { KositFinding } from "@/types/invoice";

const ubl = (iban: string) => `<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2"><cac:PaymentMeans><cbc:PaymentMeansCode>58</cbc:PaymentMeansCode><cac:PayeeFinancialAccount><cbc:ID>${iban}</cbc:ID></cac:PayeeFinancialAccount></cac:PaymentMeans></Invoice>`;
const cii = (iban: string) => `<rsm:CrossIndustryInvoice xmlns:rsm="urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100" xmlns:ram="urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100"><ram:PayeePartyCreditorFinancialAccount><ram:IBANID>${iban}</ram:IBANID></ram:PayeePartyCreditorFinancialAccount></rsm:CrossIndustryInvoice>`;
const brDe19: KositFinding = { stage: "xrechnung", ruleId: "BR-DE-19", severity: "warning", message: "[BR-DE-19] IBAN" };

describe("BR-DE-19 IBAN precision cross-check", () => {
  it("downgrades BR-DE-19 to info when the UBL IBAN DE89 3704 0044 0532 0130 00 is exactly valid", () => {
    const [finding] = reconcileIbanPrecisionFindings(ubl("DE89370400440532013000"), [brDe19]);
    expect(finding?.severity).toBe("info");
  });

  it("downgrades BR-DE-19 to info for an exactly valid CII IBAN", () => {
    const [finding] = reconcileIbanPrecisionFindings(cii("DE89370400440532013000"), [brDe19]);
    expect(finding?.severity).toBe("info");
  });

  it("keeps BR-DE-19 as a warning when the IBAN check digits are wrong", () => {
    const [finding] = reconcileIbanPrecisionFindings(ubl("DE88370400440532013000"), [brDe19]);
    expect(finding?.severity).toBe("warning");
  });

  it("keeps BR-DE-19 as a warning when the IBAN contains spaces", () => {
    const [finding] = reconcileIbanPrecisionFindings(ubl("DE89 3704 0044 0532 0130 00"), [brDe19]);
    expect(finding?.severity).toBe("warning");
  });

  it("keeps BR-DE-19 when the check digits pass but the German IBAN has 23 instead of 22 characters", () => {
    const [finding] = reconcileIbanPrecisionFindings(ubl("DE543704004405320130001"), [brDe19]);
    expect(finding?.severity).toBe("warning");
  });

  it("never touches other rules", () => {
    const other: KositFinding = { ...brDe19, ruleId: "BR-DE-15" };
    const [finding] = reconcileIbanPrecisionFindings(ubl("DE89370400440532013000"), [brDe19, other]).slice(1);
    expect(finding?.severity).toBe("warning");
  });
});
