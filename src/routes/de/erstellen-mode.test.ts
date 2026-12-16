import { describe, expect, it } from "vitest";
import { plainLabel } from "./erstellen";
describe("plainLabel", () => {
  it("strips BT codes in simple mode", () => expect(plainLabel("Rechnungsnummer (BT-1)", false)).toBe("Rechnungsnummer"));
  it("keeps optional marker", () => expect(plainLabel("Datum (BT-26, optional)", false)).toBe("Datum (optional)"));
  it("keeps codes in expert mode", () => expect(plainLabel("Menge (BT-129)", true)).toBe("Menge (BT-129)"));
});

import { stepOfIssue } from "./erstellen";
describe("stepOfIssue", () => {
  it("routes issues to their wizard step", () => {
    expect(stepOfIssue("Rechnungsnummer fehlt.")).toBe(0);
    expect(stepOfIssue("Position 1: Bezeichnung fehlt.")).toBe(1);
    expect(stepOfIssue("Lieferdatum (BT-72) ist bei einer innergemeinschaftlichen Lieferung erforderlich (BR-IC-11).")).toBe(0);
    expect(stepOfIssue("Die IBAN ist formal ungültig (Länge, Aufbau oder Prüfziffer).")).toBe(3);
  });
});
