import { describe, expect, it } from "vitest";
import { buildInvoiceFileName } from "./filename";

describe("buildInvoiceFileName", () => {
  it("creates a sortable cross-platform ZUGFeRD name", () => {
    expect(buildInvoiceFileName({ issueDate: "2026-11-23", invoiceNumber: "RE-2026-0042", buyerName: "Musterfirma GmbH", format: "zugferd" }))
      .toBe("2026-11_RE-2026-0042_Musterfirma-GmbH_ZUGFeRD.pdf");
  });

  it("removes path separators and keeps German umlauts", () => {
    const name = buildInvoiceFileName({ issueDate: "2026-01-03", invoiceNumber: "RE/42:Entwurf", buyerName: "Bäcker & Söhne", format: "xrechnung" });
    expect(name).toBe("2026-01_RE-42-Entwurf_Bäcker-Söhne_XRechnung.xml");
    expect(name).not.toMatch(/[\\/:*?"<>|]/);
  });

  it("uses safe fallbacks for incomplete values", () => {
    expect(buildInvoiceFileName({ issueDate: "", invoiceNumber: "///", buyerName: "", format: "peppol" }))
      .toBe("ohne-Datum_Rechnung_Kunde_Peppol.xml");
  });
});
