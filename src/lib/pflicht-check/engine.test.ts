import { describe, expect, it } from "vitest";
import { evaluate, evaluateFrist, nextQuestion, type Answers } from "./engine";

const NOV_2026 = new Date(2026, 10, 24);
const B2B: Answers = { ziel: "ausstellen", empfaenger: "unternehmen", kleinunternehmer: "nein", steuerfrei: "nein", kleinbetrag: "nein", edi: "nein" };

describe("Pflicht-Check", () => {
  it("entrepreneurs must be able to receive e-invoices", () => {
    expect(evaluate({ ziel: "empfangen", unternehmer: "ja" }, NOV_2026).empfang.tone).toBe("pflicht");
  });
  it("private persons have no receiving obligation", () => {
    expect(evaluate({ ziel: "empfangen", unternehmer: "nein" }, NOV_2026).empfang.tone).toBe("frei");
  });
  it("invoices to private customers need no e-invoice, but the issuer must still receive", () => {
    const r = evaluate({ ziel: "ausstellen", empfaenger: "privat" }, NOV_2026);
    expect(r.ausstellung?.kind).toBe("frei_privat");
    expect(r.empfang.tone).toBe("pflicht");
    expect(r.frist).toBeUndefined();
  });
  it("Kleinunternehmer need not issue e-invoices", () => {
    expect(evaluate({ ziel: "ausstellen", empfaenger: "unternehmen", kleinunternehmer: "ja" }, NOV_2026).ausstellung?.kind).toBe("frei_kleinunternehmer");
  });
  it("tax-exempt § 4 Nr. 8–29 supplies are excluded", () => {
    expect(evaluate({ ziel: "ausstellen", empfaenger: "unternehmen", kleinunternehmer: "nein", steuerfrei: "ja" }, NOV_2026).ausstellung?.kind).toBe("frei_steuerfrei");
  });
  it("invoices up to 250 € gross are excluded", () => {
    expect(evaluate({ ...B2B, kleinbetrag: "ja" }, NOV_2026).ausstellung?.kind).toBe("frei_kleinbetrag");
  });
  it("revenue up to 800,000 € extends the transition to 31.12.2027", () => {
    const r = evaluate({ ...B2B, umsatzBis800k: "ja" }, NOV_2026);
    expect(r.ausstellung?.kind).toBe("pflicht");
    expect(r.frist?.deadline).toBe("2027-12-31");
  });
  it("revenue above 800,000 € ends the transition on 31.12.2026 (37 days left on 24.11.2026)", () => {
    const f = evaluate({ ...B2B, umsatzBis800k: "nein" }, NOV_2026).frist;
    expect(f?.deadline).toBe("2026-12-31");
    expect(f?.daysLeft).toBe(37);
    expect(f?.expired).toBe(false);
  });
  it("unsure revenue takes the stricter 31.12.2026 deadline", () => {
    expect(evaluate({ ...B2B, umsatzBis800k: "unklar" }, NOV_2026).frist?.deadline).toBe("2026-12-31");
  });
  it("deadline expires after its last day", () => {
    expect(evaluateFrist("nein", new Date(2026, 11, 31)).expired).toBe(false);
    expect(evaluateFrist("nein", new Date(2027, 0, 1)).expired).toBe(true);
    expect(evaluateFrist("ja", new Date(2028, 0, 1)).expired).toBe(true);
  });
  it("public-sector customers get the XRechnung hint", () => {
    expect(evaluate({ ziel: "ausstellen", empfaenger: "oeffentlich" }, NOV_2026).ausstellung?.kind).toBe("oeffentlich");
  });
  it("foreign customers fall outside the German obligation", () => {
    expect(evaluate({ ziel: "ausstellen", empfaenger: "ausland" }, NOV_2026).ausstellung?.kind).toBe("ausland");
  });
  it("unsure customer type stops with a clarification result", () => {
    expect(nextQuestion({ ziel: "ausstellen", empfaenger: "unklar" })).toBeNull();
    expect(evaluate({ ziel: "ausstellen", empfaenger: "unklar" }, NOV_2026).ausstellung?.kind).toBe("klaerung");
  });
  it("unsure tax exemption stops with a clarification result", () => {
    const a: Answers = { ziel: "ausstellen", empfaenger: "unternehmen", kleinunternehmer: "nein", steuerfrei: "unklar" };
    expect(nextQuestion(a)).toBeNull();
    expect(evaluate(a, NOV_2026).ausstellung?.kind).toBe("klaerung");
  });
  it("EDI extends the transition to 31.12.2027 regardless of revenue", () => {
    const a: Answers = { ...B2B, edi: "ja" };
    expect(nextQuestion(a)).toBeNull();
    const f = evaluate(a, NOV_2026).frist;
    expect(f?.deadline).toBe("2027-12-31");
    expect(f?.edi).toBe(true);
  });
  it("asks EDI before revenue", () => {
    expect(nextQuestion({ ziel: "ausstellen", empfaenger: "unternehmen", kleinunternehmer: "nein", steuerfrei: "nein", kleinbetrag: "nein" })).toBe("edi");
    expect(nextQuestion({ ...B2B })).toBe("umsatzBis800k");
    expect(nextQuestion({ ...B2B, umsatzBis800k: "ja" })).toBeNull();
  });
  it("unsure Kleinunternehmer status stops with a clarification result", () => {
    const a: Answers = { ziel: "ausstellen", empfaenger: "unternehmen", kleinunternehmer: "unklar" };
    expect(nextQuestion(a)).toBeNull();
    expect(evaluate(a, NOV_2026).ausstellung?.kind).toBe("klaerung");
  });
  it("unsure invoice amount stops with a clarification result", () => {
    const a: Answers = { ...B2B, kleinbetrag: "unklar" };
    expect(nextQuestion(a)).toBeNull();
    expect(evaluate(a, NOV_2026).ausstellung?.kind).toBe("klaerung");
  });
  it("unsure entrepreneur status gives a neutral hint, not an obligation", () => {
    expect(evaluate({ ziel: "empfangen", unternehmer: "unklar" }, NOV_2026).empfang.tone).toBe("hinweis");
  });
});
