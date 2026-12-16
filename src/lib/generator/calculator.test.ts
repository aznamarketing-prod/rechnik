import { describe, expect, it } from "vitest";
import { evaluateAmountInput, calculateDocumentTotals, calculateTotals, formatAmount, formatUnitPrice, lineNet, MAX_QUANTITY, MAX_UNIT_PRICE, parseAmountInput, round2 } from "./calculator";
import type { GeneratorLine } from "./model";

describe("generator calculator", () => {
  it("keeps 4-decimal unit prices", () => {
    expect(formatUnitPrice(1.2345)).toBe("1.2345");
    expect(formatUnitPrice(50)).toBe("50.00");
    expect(formatUnitPrice(0.125)).toBe("0.125");
  });
  it("rounds half up away from zero", () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(-1.005)).toBe(-1.01);
  });
  it("uses the 4-decimal price for line nets", () => {
    expect(lineNet(3, 0.3333)).toBe(1);
    expect(lineNet(1000, 0.12345)).toBe(123.5);
  });
  it("sums rounded line nets and computes VAT once", () => {
    const totals = calculateTotals([{ quantity: 1, unitNetPrice: 0.005 }, { quantity: 1, unitNetPrice: 0.005 }], 19);
    expect(totals.lineNets).toEqual([0.01, 0.01]);
    expect(totals.lineTotal).toBe(0.02);
    expect(calculateTotals([{ quantity: 2, unitNetPrice: 50 }, { quantity: 1, unitNetPrice: 25 }], 19)).toMatchObject({ taxTotal: 23.75, payable: 148.75 });
  });
  it("multiplies quantity and price exactly before rounding once", () => {
    expect(lineNet(825, 1405.7078)).toBe(1159708.94);
    expect(lineNet(382.7, 3336.95)).toBe(1277050.77);
    expect(formatAmount(-0.001)).toBe("0.00");
    expect(() => round2(Number.NaN)).toThrow(RangeError);
  });
  it("rejects a non-finite tax rate", () => {
    expect(() => calculateTotals([{ quantity: 1, unitNetPrice: 1 }], Number.NaN)).toThrow(RangeError);
  });
  it("rejects non-finite input", () => {
    expect(() => calculateTotals([{ quantity: Number.NaN, unitNetPrice: 1 }], 19)).toThrow(RangeError);
  });
  it("groups mixed 19% and 7% lines into exact BR-CO-14/17 subtotals", () => {
    const lines: GeneratorLine[] = [
      { id: "1", description: "A", quantity: 1, unitCode: "H87", unitNetPrice: 100, taxRate: 19 },
      { id: "2", description: "B", quantity: 1, unitCode: "H87", unitNetPrice: 50, taxRate: 7 },
    ];
    const totals = calculateDocumentTotals(lines, "standard19");
    expect(totals.subtotals).toEqual([
      { category: "S", rate: 19, taxableAmount: 100, taxAmount: 19 },
      { category: "S", rate: 7, taxableAmount: 50, taxAmount: 3.5 },
    ]);
    expect(totals).toMatchObject({ lineTotal: 150, taxTotal: 22.5, payable: 172.5 });
  });
  it("consolidates every §19 line into exactly one E subtotal", () => {
    const lines: GeneratorLine[] = [
      { id: "1", description: "A", quantity: 1, unitCode: "H87", unitNetPrice: 100, taxRate: 19 },
      { id: "2", description: "B", quantity: 1, unitCode: "H87", unitNetPrice: 50, taxRate: 7 },
    ];
    const totals = calculateDocumentTotals(lines, "smallBusiness");
    expect(totals.subtotals).toHaveLength(1);
    expect(totals.subtotals[0]).toMatchObject({ category: "E", rate: 0, taxableAmount: 150, taxAmount: 0 });
    expect(totals.payable).toBe(150);
  });
});

describe("form number input safety", () => {
  it("treats a cleared or non-numeric field as 0 instead of crashing", () => {
    expect(parseAmountInput("", MAX_QUANTITY)).toBe(0);
    expect(parseAmountInput("abc", MAX_QUANTITY)).toBe(0);
  });
  it("accepts a German decimal comma: '12,5' → 12.5", () => {
    expect(parseAmountInput("12,5", MAX_UNIT_PRICE)).toBe(12.5);
  });
  it("rejects negative values and caps quantity at 999,999 and unit price at 99,999,999.99", () => {
    expect(parseAmountInput("-3", MAX_QUANTITY)).toBe(0);
    expect(parseAmountInput("5000000", MAX_QUANTITY)).toBe(999_999);
    expect(parseAmountInput("1e12", MAX_UNIT_PRICE)).toBe(99_999_999.99);
  });
});


describe("explicit form amount feedback", () => {
  it.each(["1.234,56", "1 234,56", "1\u00a0234,56", "1\u202f234,56", "1234.56", "1 234.56", "1234,56"])("parses %s as 1234.56", (raw) => {
    expect(evaluateAmountInput(raw, MAX_UNIT_PRICE)).toEqual({ ok: true, value: 1234.56 });
  });
  it.each(["1.23,45", "1 23,45", "1,234.56", "12 34", "--1", "NaN", "Infinity"])("rejects malformed input %s", (raw) => {
    expect(evaluateAmountInput(raw, MAX_UNIT_PRICE).ok).toBe(false);
  });
  it("accepts decimal dot precision and trailing separators while typing", () => {
    expect(evaluateAmountInput("1.2345", MAX_UNIT_PRICE)).toEqual({ ok: true, value: 1.2345 });
    expect(evaluateAmountInput("12,", MAX_UNIT_PRICE)).toEqual({ ok: true, value: 12 });
  });
  it("reports negative quantities instead of treating them as a valid zero", () => {
    expect(evaluateAmountInput("-1", MAX_QUANTITY)).toMatchObject({ ok: false, value: 0 });
  });
  it("flags the exact quantity limit 999999 and accepts the boundary", () => {
    expect(evaluateAmountInput("999999", MAX_QUANTITY)).toEqual({ ok: true, value: 999999 });
    expect(evaluateAmountInput("1000000", MAX_QUANTITY)).toMatchObject({ ok: false, value: 999999 });
  });
  it("flags the exact unit price limit 99999999.99 and accepts the boundary", () => {
    expect(evaluateAmountInput("99999999,99", MAX_UNIT_PRICE)).toEqual({ ok: true, value: 99999999.99 });
    expect(evaluateAmountInput("100000000", MAX_UNIT_PRICE)).toMatchObject({ ok: false, value: 99999999.99 });
  });
});
