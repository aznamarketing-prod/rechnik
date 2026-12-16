import Big from "big.js";
import { describe, expect, it } from "vitest";
import { Dec, dec, decToFixed, decToNumber } from "./decimal";

describe("isolated decimal constructor", () => {
  it("does not change the shared Big defaults", () => {
    const before = Dec.DP;
    Dec.DP = 7;
    expect(Big.DP).toBe(20);
    Dec.DP = before;
    expect(Dec).not.toBe(Big);
  });
  it("rounds ties away from zero and never yields negative zero", () => {
    expect(decToNumber(dec(1.005).round(2))).toBe(1.01);
    expect(decToNumber(dec(-1.005).round(2))).toBe(-1.01);
    expect(Object.is(decToNumber(dec(-0.001).round(2)), 0)).toBe(true);
    expect(decToFixed(dec(-0.001), 2)).toBe("0.00");
    expect(decToFixed(dec(-0), 2)).toBe("0.00");
  });
  it("rejects non-finite values", () => {
    expect(() => dec(Number.NaN)).toThrow(RangeError);
    expect(() => dec(Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });
});
