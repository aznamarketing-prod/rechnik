import { describe, it, expect } from "vitest";
import { assertNoDoctypeInProlog, decodeEntities, parseVatCategory, parseCiiDate } from "./xml-parser";
import { fmtMoney } from "../report";

describe("batch1 parser hardening", () => {
  it("rejects DOCTYPE in prolog, ignores it in comments", () => {
    expect(() => assertNoDoctypeInProlog('<?xml version="1.0"?><!DOCTYPE x><x/>')).toThrow(/DOCTYPE/);
    expect(() => assertNoDoctypeInProlog('<?xml version="1.0"?><!-- <!DOCTYPE --><rsm:X/>')).not.toThrow();
    expect(() => assertNoDoctypeInProlog("<!-- open <x/>")).toThrow();
  });
  it("decodes only legal entities", () => {
    expect(decodeEntities("&amp;&#65;&#x41;")).toBe("&AA");
    for (const bad of ["&#0;", "&#xD800;", "&#xFFFE;", "&euro;", "&nbsp;"]) expect(() => decodeEntities(bad)).toThrow();
  });
  it("closed VAT categories", () => {
    expect(parseVatCategory("M")).toBe("M");
    expect(parseVatCategory("B")).toBe("UNKNOWN");
    expect(parseVatCategory(undefined)).toBe("UNKNOWN");
  });
  it("strict CII dates", () => {
    expect(parseCiiDate("20261105", "102")).toBe("2026-11-05");
    expect(parseCiiDate("202611", "610")).toBeUndefined();
    expect(parseCiiDate("20260231", "102")).toBeUndefined();
  });
  it("fmtMoney is NaN-safe", () => {
    expect(fmtMoney(Number.NaN, "EUR")).toBe("—");
    expect(fmtMoney(Infinity)).toBe("—");
    expect(fmtMoney(1234.5, "EUR")).toBe("1.234,50 EUR");
  });
});
