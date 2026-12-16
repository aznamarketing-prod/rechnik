import { describe, it, expect } from "vitest";
import { isValidElement } from "react";
import { renderInline } from "./ArticleBody";

describe("renderInline", () => {
  it("drops unsafe link schemes to plain text", () => {
    const r = renderInline("[x](javascript:alert(1))");
    expect(r.some((n) => isValidElement(n))).toBe(false);
  });
  it("renders bold as element", () => {
    const r = renderInline("a **b** c");
    expect(r.length).toBe(3);
    expect(isValidElement(r[1])).toBe(true);
  });
});
