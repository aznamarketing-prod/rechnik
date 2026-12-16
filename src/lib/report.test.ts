import { describe, expect, it } from "vitest";
import { overallResult } from "./report";
import type { KositResult, ValidationResult } from "@/types/invoice";

const v = (valid: boolean): ValidationResult => ({ valid, ruleVersion: "t", checkedAt: "2026-01-01T00:00:00Z", profileName: "XRechnung", results: [] });
const k = (status: KositResult["status"], accepted: boolean | null): KositResult => ({ status, accepted, configurationVersion: "x", specification: "x", checkedAt: "2026-01-01T00:00:00Z", durationMs: 1, manifestSha256: "x", findings: [] });

describe("overallResult", () => {
  it("reports errors when the official check rejects despite a clean pre-check", () => {
    expect(overallResult(v(true), k("completed", false))).toBe("Fehler gefunden");
  });
  it("reports errors when the pre-check fails even if the official check accepts", () => {
    expect(overallResult(v(false), k("completed", true))).toBe("Fehler gefunden");
  });
  it("claims official acceptance only when the official check completed and accepted", () => {
    expect(overallResult(v(true), k("completed", true))).toContain("durchgeführten Prüfungen");
    expect(overallResult(v(true), null)).toContain("nicht abgeschlossen");
    expect(overallResult(v(true), k("no_scenario", null))).toContain("nicht abgeschlossen");
  });
});
