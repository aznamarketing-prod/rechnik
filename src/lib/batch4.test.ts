import { describe, it, expect } from "vitest";
import { El } from "./parser/xml-parser";

describe("El.attrNs", () => {
  const ns = new Map([["x", "urn:x"], ["", "urn:default"]]);
  const el = new El({ "@_x:code": "A", "@_code": "B" }, ns);
  it("resolves prefixed attribute by namespace URI", () => expect(el.attrNs("urn:x", "code")).toBe("A"));
  it("unprefixed attribute is in no namespace", () => {
    expect(el.attrNs("", "code")).toBe("B");
    expect(el.attrNs("urn:default", "code")).toBeUndefined();
  });
});
