import { describe, it, expect } from "vitest";
import { toMinorUnits } from "@/lib/validator/rules";
import { overallResult } from "@/lib/report";
import type { ValidationResult } from "@/types/invoice";

describe("ship fixes", () => {
  it("absorbs float drift", () => {
    expect(toMinorUnits(0.1 + 0.2)).toBe(30);
    expect(toMinorUnits(10.1 + 20.2)).toBe(3030);
  });
  it("parses strings exactly", () => {
    expect(toMinorUnits("123.45")).toBe(12345);
    expect(toMinorUnits("123.4")).toBe(12340);
    expect(toMinorUnits("1.005")).toBeNull();
    expect(toMinorUnits(1.005)).toBeNull();
  });
  it("unevaluable is not reported as error", () => {
    const v = { valid: false, status: "not_evaluable", hasUnevaluable: true, ruleVersion: "x", checkedAt: "", results: [] } as unknown as ValidationResult;
    expect(overallResult(v, null)).toMatch(/nicht möglich/);
  });
});
