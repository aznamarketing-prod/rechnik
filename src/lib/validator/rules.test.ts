import { describe, expect, it } from "vitest";
import { lineNetExpected, validateInvoice } from "@/lib/validator/rules";
import type { InvoiceLine, UnifiedInvoice } from "@/types/invoice";

const line = (p: Partial<InvoiceLine> = {}): InvoiceLine => ({
  id: "1", description: "x", quantity: 3, unitCode: "C62", unitNetPrice: 10, priceBaseQuantity: 1,
  vatCategory: "S", vatRate: 19, netAmount: 30, ...p,
});
const lineNet = (l: InvoiceLine) =>
  validateInvoice({ profileName: "EN 16931", lines: [l], seller: {}, buyer: {}, taxes: [], currency: "EUR",
    totals: { lineTotal: l.netAmount, taxExclusive: 0, taxTotal: 0, taxInclusive: 0, prepaid: 0, rounding: 0, payable: 0 }, payment: {}, notes: [] } as unknown as UnifiedInvoice)
    .results.find((r) => r.ruleId === "ERW-PRECHECK-LINE-NET");

describe("ERW-PRECHECK-LINE-NET (heuristic for R120)", () => {
  it("passes a correct line", () => expect(lineNet(line())?.passed).toBe(true));
  for (const field of ["quantity", "unitNetPrice", "netAmount", "priceBaseQuantity", "lineCharges", "lineAllowances"] as const) {
    it(`fails as not evaluable when ${field} is NaN`, () => {
      const res = lineNet(line({ [field]: Number.NaN }));
      expect(res?.passed).toBe(false);
      expect(res?.severity).toBe("error");
      expect(res?.message).toMatch(/nicht möglich/);
    });
    it(`fails as not evaluable when ${field} is Infinity`, () => expect(lineNet(line({ [field]: Infinity }))?.passed).toBe(false));
  }
  it("rejects base quantity 0 and negative", () => {
    expect(lineNetExpected(line({ priceBaseQuantity: 0 }))).toBeNull();
    expect(lineNetExpected(line({ priceBaseQuantity: -1 }))).toBeNull();
  });
  it("multiplies before dividing so repeating base-quantity quotients stay exact", () => {
    expect(lineNetExpected(line({ quantity: 3, unitNetPrice: 2.005, priceBaseQuantity: 3 }))).toBe(2.005);
  });
  it("never throws on a zero, negative or missing base quantity", () => {
    for (const priceBaseQuantity of [0, -1, Number.NaN]) {
      expect(lineNetExpected(line({ priceBaseQuantity }))).toBeNull();
      expect(() => lineNet(line({ priceBaseQuantity }))).not.toThrow();
    }
  });
  it("applies charge and allowance together without intermediate rounding", () =>
    expect(lineNetExpected(line({ quantity: 3, unitNetPrice: 0.3333, lineCharges: 2, lineAllowances: 1 }))).toBeCloseTo(1.9999, 10));
  it("accepts a difference of exactly 0.02 and rejects 0.021", () => {
    expect(lineNet(line({ netAmount: 30.02 }))?.passed).toBe(true);
    expect(lineNet(line({ netAmount: 30.021 }))?.passed).toBe(false);
  });
  it("handles price base quantity per 100 and credit-note style negative quantity", () => {
    expect(lineNet(line({ quantity: 250, unitNetPrice: 12.5, priceBaseQuantity: 100, netAmount: 31.25 }))?.passed).toBe(true);
    expect(lineNet(line({ quantity: -2, netAmount: -20 }))?.passed).toBe(true);
  });
  it("accepts a negative return line on an invoice", () => {
    expect(lineNet(line({ quantity: -3, unitNetPrice: 10, netAmount: -30 }))?.passed).toBe(true);
  });
  it("accepts a negative credit-note line with a price base quantity", () => {
    expect(lineNet(line({ quantity: -250, unitNetPrice: 12.5, priceBaseQuantity: 100, netAmount: -31.25 }))?.passed).toBe(true);
  });
  it("still rejects an arithmetically inconsistent negative line", () => {
    expect(lineNet(line({ quantity: -3, unitNetPrice: 10, netAmount: 30 }))?.passed).toBe(false);
  });
  it("handles large amounts", () => expect(lineNet(line({ quantity: 1_000_000, unitNetPrice: 1234.56, netAmount: 1_234_560_000 }))?.passed).toBe(true));
});
