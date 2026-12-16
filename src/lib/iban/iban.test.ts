import { describe, expect, it } from "vitest";
import { checkIban } from "@/lib/iban/iban";
import { classifyAccount } from "@/lib/parser/xml-parser";

describe("IBAN registry check", () => {
  it("accepts a valid German IBAN with spaces", () => expect(checkIban("DE02 1203 0000 0000 2020 51")).toEqual({ valid: true }));
  it("rejects a German IBAN with wrong length even if generic shape fits", () =>
    expect(checkIban("DE021203000000002020511")).toEqual({ valid: false, issue: "WRONG_LENGTH" }));
  it("rejects letters in the numeric German BBAN", () =>
    expect(checkIban("DE0212030000000020205A")).toEqual({ valid: false, issue: "BBAN_FORMAT" }));
  it("rejects a wrong checksum", () => expect(checkIban("DE03120300000000202051")).toEqual({ valid: false, issue: "CHECKSUM" }));
  it("rejects unknown countries", () => expect(checkIban("XX02120300000000202051")).toEqual({ valid: false, issue: "UNSUPPORTED_COUNTRY" }));
  it("keeps an unsupported declared IBAN country distinct from a checksum failure", () =>
    expect(classifyAccount("XX02120300000000202051", undefined, undefined, "cii-iban-id")).toMatchObject({ classification: "invalid-iban", issues: ["UNSUPPORTED_COUNTRY"] }));
});

describe("account classification", () => {
  it("CII IBANID with bad checksum is invalid-iban, not other", () =>
    expect(classifyAccount("DE03120300000000202051", undefined, undefined, "cii-iban-id")?.classification).toBe("invalid-iban"));
  it("whitespace and placeholders are unknown", () => {
    expect(classifyAccount("   ", undefined, undefined, "ubl-account-id")?.classification).toBe("unknown");
    expect(classifyAccount("???", undefined, undefined, "cii-proprietary-id")?.classification).toBe("unknown");
    expect(classifyAccount("not provided", undefined, undefined, "ubl-account-id")?.classification).toBe("unknown");
  });
  it("CII ProprietaryID is other-account-identifier", () =>
    expect(classifyAccount("1234567", undefined, undefined, "cii-proprietary-id")?.classification).toBe("other-account-identifier"));
  it("does not treat scheme 0130 as an IBAN marker", () =>
    expect(classifyAccount("DE02120300000000202051", undefined, "0130", "ubl-account-id")?.classification).toBe("other-account-identifier"));
  it("UBL value without scheme that only looks like an IBAN but fails is unknown", () =>
    expect(classifyAccount("AB12CDEF12345678", undefined, undefined, "ubl-account-id")?.classification).toBe("unknown"));
});
