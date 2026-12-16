import { describe, it, expect } from "vitest";
import { decodeEntities } from "./xml-parser";
describe("decodeEntities hardening", () => {
  it("rejects invalid XML code points", () => {
    expect(() => decodeEntities("a&#0;b")).toThrow();
    expect(decodeEntities("&#65;&#x9;")).toBe("A\t");
  });
});
