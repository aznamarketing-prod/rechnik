import { describe, expect, it } from "vitest";
import { toMinorUnits } from "./rules";

describe("toMinorUnits", () => {
  it("converts exact decimals", () => {
    expect(toMinorUnits(10.1)).toBe(1010);
    expect(toMinorUnits(-0.05)).toBe(-5);
    expect(toMinorUnits(0.1 + 0.2)).toBe(30);
  });
  it("rejects more than two decimals and non-finite", () => {
    expect(toMinorUnits(1.005)).toBeNull();
    expect(toMinorUnits(NaN)).toBeNull();
  });
});
