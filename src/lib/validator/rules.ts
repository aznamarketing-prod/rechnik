import type { RuleResult, UnifiedInvoice, ValidationResult } from "@/types/invoice";
import { dec, decToNumber } from "@/lib/decimal";

export const RULE_VERSION = "Rechnik-Vorprüfung 0.5 (Auswahl EN 16931 / XRechnung 3.0)";
/** Absolute tolerance for document-level sums (cent rounding). */
export const SUM_TOLERANCE = 0.005;
/**
 * Numerical slack of the published PEPPOL-EN16931-R120 rule, in the invoice currency (not a tax-law tolerance).
 * Evaluated in exact decimal arithmetic (multiply before dividing), like the official artefacts.
 */
export const LINE_NET_SLACK = 0.02;

type Rule = (inv: UnifiedInvoice) => RuleResult | null; // null = not applicable for this profile
const near = (a: number, b: number, tol = SUM_TOLERANCE) => Math.abs(a - b) <= tol + 1e-9;
const UNEVALUABLE_TOTALS = "Prüfung nicht möglich: Rechnungsbetrag, Nettobetrag oder Steuerbetrag fehlt oder ist ungültig";
const finite = (...values: number[]) => values.every(Number.isFinite);

/**
 * Exact minor units (cents) of a decimal amount without IEEE-754 drift.
 * Returns null for non-finite values or values with more than two decimal digits.
 */
export function toMinorUnits(val: number | string): number | null {
  if (typeof val === "string") {
    const m = /^(-)?(\d+)(?:\.(\d{1,2}))?$/.exec(val.trim());
    if (!m) return null;
    const c = Number(m[2]) * 100 + Number((m[3] ?? "").padEnd(2, "0"));
    return Number.isSafeInteger(c) ? (m[1] && c !== 0 ? -c : c) : null;
  }
  if (!Number.isFinite(val)) return null;
  const m = /^(-)?(\d+)(?:\.(\d{1,2}))?$/.exec(String(val));
  if (m) {
    const c = Number(m[2]) * 100 + Number((m[3] ?? "").padEnd(2, "0") || 0);
    return Number.isSafeInteger(c) ? (m[1] ? -c : c) : null;
  }
  // IEEE-754 drift (e.g. 10.10 + 20.20 = 30.299999999999997): accept within 1e-6 cent; genuine 3+ decimals rejected.
  const c = Math.round(val * 100);
  return Number.isSafeInteger(c) && Math.abs(val * 100 - c) < 1e-6 ? c : null;
}
const cents = (...vals: number[]) => { const c = vals.map(toMinorUnits); return c.every((x): x is number => x !== null) ? c : null; };
const NOT_EXACT = " (Betrag fehlt, ist ungültig oder hat mehr als zwei Nachkommastellen)";
const NO_LINE_PROFILES = new Set(["MINIMUM", "BASIC WL"]);
const r = (
  ruleId: string,
  passed: boolean,
  message: string,
  severity: RuleResult["severity"] = "error",
  tier: RuleResult["tier"] = 2,
  relatedRule?: string,
  status: RuleResult["status"] = passed ? "passed" : "failed",
): RuleResult => ({ ruleId, tier, severity, passed, status, message, ...(relatedRule ? { relatedRule } : {}) });

export const rules: Rule[] = [
  (i) => r("BR-02", !!i.number, "Rechnungsnummer (BT-1) erforderlich"),
  (i) => r("BR-03", !!i.issueDate, "Rechnungsdatum (BT-2) erforderlich"),
  (i) => r("BR-05", !!i.currency, "Währungscode (BT-5) erforderlich"),
  (i) => r("BR-06", !!i.seller.name, "Name des Verkäufers (BT-27) erforderlich"),
  (i) => r("BR-07", !!i.buyer.name, "Name des Käufers (BT-44) erforderlich"),
  (i) => (NO_LINE_PROFILES.has(i.profileName) ? null : r("BR-16", i.lines.length > 0, "Mindestens eine Rechnungsposition (BG-25) erforderlich")),
  (i) => {
    if (NO_LINE_PROFILES.has(i.profileName)) return null;
    const c = cents(i.totals.lineTotal, ...i.lines.map((l) => l.netAmount));
    if (!c) return r("ERW-PRECHECK-LINE-SUM", false, "Prüfung nicht möglich: Summe der Positionsnettobeträge (BT-106) oder ein Positionsbetrag (BT-131)" + NOT_EXACT, "error", 2, "BR-CO-10", "not_evaluable");
    const [total, ...lines] = c;
    return r("ERW-PRECHECK-LINE-SUM", total === lines.reduce((s, x) => s + x, 0), "Summe Positionsnettobeträge (BT-106) = Σ Positionsnettobetrag (BT-131), centgenau", "error", 2, "BR-CO-10");
  },
  (i) => {
    if (NO_LINE_PROFILES.has(i.profileName) || i.lines.length === 0) return null; // BR-16 reports missing lines
    const unevaluable: string[] = [];
    const bad: string[] = [];
    for (const l of i.lines) {
      const expected = lineNetExpected(l);
      if (expected === null || !Number.isFinite(l.netAmount)) unevaluable.push(l.id || "?");
      else if (dec(l.netAmount).minus(dec(expected)).abs().gt(LINE_NET_SLACK)) bad.push(l.id || "?");
    }
    const parts = [
      bad.length ? `Positionsbetrag weicht bei Position ${bad.join(", ")} um mehr als ${LINE_NET_SLACK.toFixed(2)} ${i.currency} von Menge × (Preis / Basismenge) + Zuschläge − Abschläge ab` : "",
      unevaluable.length ? `Rechnerische Prüfung nicht möglich bei Position ${unevaluable.join(", ")}: fehlende oder ungültige Zahlenwerte` : "",
    ].filter(Boolean);
    return r(
      "ERW-PRECHECK-LINE-NET",
      parts.length === 0,
      parts.length ? parts.join(". ") : "Positionsbetrag = Menge × (Preis / Basismenge) + Zuschläge − Abschläge (Näherungsprüfung)",
      unevaluable.length ? "error" : "warning",
      2,
      "PEPPOL-EN16931-R120",
      parts.length === 0 ? "passed" : unevaluable.length ? "not_evaluable" : "failed",
    );
  },
  (i) => {
    const c = cents(i.totals.taxInclusive, i.totals.taxExclusive, i.totals.taxTotal);
    if (!c) return r("ERW-PRECHECK-VAT-SUM", false, UNEVALUABLE_TOTALS + NOT_EXACT, "error", 2, "BR-CO-15", "not_evaluable");
    return r("ERW-PRECHECK-VAT-SUM", c[0] === c[1]! + c[2]!, "Bruttobetrag (BT-112) = Nettobetrag (BT-109) + Steuerbetrag (BT-110), centgenau", "error", 2, "BR-CO-15");
  },
  (i) => {
    const c = cents(i.totals.payable, i.totals.taxInclusive, i.totals.prepaid, i.totals.rounding);
    if (!c) return r("ERW-PRECHECK-PAYABLE", false, "Prüfung nicht möglich: Zahlbetrag, Bruttobetrag, Vorauszahlung oder Rundung" + NOT_EXACT, "error", 2, "BR-CO-16", "not_evaluable");
    const [pay, gross, pre, rnd] = c as [number, number, number, number];
    return r("ERW-PRECHECK-PAYABLE", pay === gross - pre + rnd, "Zahlbetrag (BT-115) = Brutto (BT-112) − Vorauszahlung (BT-113) + Rundung (BT-114, fehlend = 0), centgenau", "error", 2, "BR-CO-16");
  },
  (i) =>
    i.profileName === "XRechnung"
      ? r(
          "BR-DE-15",
          !!i.buyerReference,
          i.buyerReference
            ? "Käuferreferenz (BT-10) vorhanden"
            : "Die erforderliche Käuferreferenz (BT-10) fehlt oder ist leer. Bei Rechnungen an öffentliche Auftraggeber kann die vom Empfänger mitgeteilte Leitweg-ID als Käuferreferenz erforderlich sein.",
        )
      : null,
  (i) => {
    const e = i.taxes.filter((t) => t.category === "E");
    return e.length ? r("BR-E-10", e.every((t) => !!t.exemptionReason), "Steuerbefreiung (Kategorie E) braucht Befreiungsgrund (BT-120/121)") : null;
  },
  (i) => {
    const ae = i.taxes.filter((t) => t.category === "AE");
    return ae.length ? r("BR-AE-10", ae.every((t) => !!t.exemptionReason), "Reverse Charge (Kategorie AE) braucht Befreiungsgrund oder -code (BT-120/121)") : null;
  },
  (i) =>
    i.taxes.some((t) => t.category === "E")
      ? r("HINWEIS-E", true, "Steuerbefreiung angegeben. Prüfen Sie, ob der Befreiungsgrund zur Leistung passt. Bei § 19 UStG ist der entsprechende Hinweis erforderlich.", "info", 3)
      : null,
  (i) =>
    i.taxes.some((t) => t.category === "AE")
      ? r("HINWEIS-AE", true, "Reverse Charge: Nach § 14a Abs. 5 UStG ist die Angabe „Steuerschuldnerschaft des Leistungsempfängers“ erforderlich – bitte inhaltlich prüfen.", "info", 3)
      : null,
];

/**
 * Expected BT-131 per published R120 order: quantity × (price ÷ base) + charges − allowances.
 * Negative quantities and line amounts are valid for returns and credit-note lines; only the
 * price base quantity must be positive. The generator wizard separately limits new draft items.
 * Returns null when any operand is non-finite or the calculation is otherwise not evaluable.
 */
export function lineNetExpected(l: UnifiedInvoice["lines"][number]): number | null {
  const charges = l.lineCharges ?? 0;
  const allowances = l.lineAllowances ?? 0;
  const values = [l.quantity, l.unitNetPrice, l.priceBaseQuantity, charges, allowances];
  if (!values.every(Number.isFinite) || l.priceBaseQuantity <= 0) return null;
  return decToNumber(dec(l.quantity).times(dec(l.unitNetPrice)).div(dec(l.priceBaseQuantity)).plus(dec(charges)).minus(dec(allowances)));
}

export function validateInvoice(inv: UnifiedInvoice): ValidationResult {
  const results = rules.map((rule) => rule(inv)).filter((x): x is RuleResult => x !== null);
  const failed = results.some((x) => x.status === "failed" && x.severity === "error");
  const unevaluable = results.some((x) => x.status === "not_evaluable");
  return {
    valid: !failed && !unevaluable,
    status: failed ? "failed" : unevaluable ? "not_evaluable" : "passed",
    hasUnevaluable: unevaluable,
    ruleVersion: RULE_VERSION,
    checkedAt: new Date().toISOString(),
    profileName: inv.profileName,
    results,
  };
}
