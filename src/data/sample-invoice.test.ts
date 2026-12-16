import { readFile } from "node:fs/promises";
import path from "node:path";
import SaxonJS from "saxon-js";
import { memoryPages, validateXML } from "xmllint-wasm";
import { describe, expect, it } from "vitest";
import { runKositWithAdapter, type KositEngineAdapter } from "@/lib/kosit/engine";
import { parseInvoiceXml } from "@/lib/parser/xml-parser";
import { buildSampleInvoiceXml } from "./sample-invoice";

const root = "public/kosit/v2026-08-31";
const adapter: KositEngineAdapter = {
  readBytes: async (relativePath) => {
    const bytes = await readFile(path.join(root, relativePath));
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  },
  readText: (relativePath) => readFile(path.join(root, relativePath), "utf8"),
  validateSchema: ({ xml, schema, preload }) => validateXML({ xml: { fileName: "invoice.xml", contents: xml }, schema, preload, maxMemoryPages: memoryPages.GiB }),
  transform: async (stylesheetInternal, sourceText) => (await SaxonJS.transform({ stylesheetInternal, sourceText, destination: "serialized" }, "async")).principalResult,
};

describe("homepage sample invoice", () => {
  it("is a valid XRechnung that passes the official KoSIT rules without errors or warnings", async () => {
    const result = await runKositWithAdapter(buildSampleInvoiceXml(), adapter);
    expect(result.status).toBe("completed");
    expect(result.findings.filter((f) => f.severity !== "info")).toEqual([]);
    expect(result.accepted).toBe(true);
  }, 30_000);

  it("totals 1.151,33 € payable (967,50 € net + 183,83 € VAT at 19 %)", () => {
    const invoice = parseInvoiceXml(buildSampleInvoiceXml());
    expect(invoice.totals.payable).toBe(1151.33);
  });
});
