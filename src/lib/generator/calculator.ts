import type { GeneratorLine, GeneratorTaxMode } from "./model";
import { Dec, dec, decToFixed, decToNumber } from "@/lib/decimal";

/** Canonical generator arithmetic (EN 16931): unit prices keep 4 decimals (BT-146),
 *  line nets (BT-131) round to 2, totals sum rounded line nets (BR-CO-10),
 *  VAT is computed once per subtotal (BR-CO-17) and BT-110 equals the subtotal sum (BR-CO-14). */
export const round2 = (value: number) => decToNumber(dec(value).round(2));
export const round4 = (value: number) => decToNumber(dec(value).round(4));
export const formatAmount = (value: number) => decToFixed(dec(value), 2);
export const formatUnitPrice = (value: number) => {
  const fixed = decToFixed(dec(value), 4);
  return fixed.replace(/(\.\d{2}\d*?)0+$/, "$1");
};
const sum = (values: number[]) => values.reduce((total, value) => total.plus(dec(value)), new Dec(0));
/** Strict on purpose: non-finite values throw so a broken amount can never be serialized as 0.
 *  Form inputs are kept finite by parseAmountInput. Exact decimal product, rounded once. */
export const lineNet = (quantity: number, unitPrice: number) => decToNumber(dec(quantity).times(dec(unitPrice).round(4)).round(2));
export const MAX_QUANTITY = 999_999;
export const MAX_UNIT_PRICE = 99_999_999.99;
export type AmountInputResult = { ok: true; value: number } | { ok: false; value: number; reason: string };

/** Decimal dot or comma; grouped thousands must be structurally valid. A lone dot is decimal. */
export function evaluateAmountInput(raw: string, max: number): AmountInputResult {
  const clean = raw.trim().replace(/[\u00a0\u202f]/g, " ");
  if (!clean) return { ok: true, value: 0 };
  let normalized: string;
  if (/^\d{1,3}(?:\.\d{3})+,\d*$/.test(clean)) normalized = clean.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(?: \d{3})+(?:[.,]\d*)?$/.test(clean)) normalized = clean.replace(/ /g, "").replace(",", ".");
  else if (/^-?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:[eE][+-]?\d+)?$/.test(clean)) normalized = clean.replace(",", ".");
  else return { ok: false, value: 0, reason: "Bitte eine Zahl eingeben, zum Beispiel 1234,56 oder 1.234,56." };
  const value = Number(normalized);
  if (!Number.isFinite(value) || value < 0) return { ok: false, value: 0, reason: "Bitte eine endliche Zahl ab 0 eingeben." };
  if (value > max) return { ok: false, value: max, reason: `Höchstens ${max.toLocaleString("de-DE")} zulässig. Bitte den eingegebenen Wert korrigieren.` };
  return { ok: true, value };
}

/** Compatibility helper; the form uses evaluateAmountInput so rejection/capping is never invisible. */
export function parseAmountInput(raw: string, max: number): number {
  return evaluateAmountInput(raw, max).value;
}

export type TaxCategory = "S" | "E" | "AE" | "K";
export interface TaxLineConfiguration {
  category: TaxCategory;
  rate: number;
  reasonCode?: string;
  reason?: string;
}
export interface TaxSubtotalGroup extends TaxLineConfiguration {
  taxableAmount: number;
  taxAmount: number;
}
export interface CalculatedTotals {
  lineNets: number[];
  lineTotal: number;
  taxTotal: number;
  taxInclusive: number;
  payable: number;
}
export interface CalculatedDocumentTotals extends CalculatedTotals {
  subtotals: TaxSubtotalGroup[];
}

export const SMALL_BUSINESS_EXEMPTION = "Keine Umsatzsteuer gemäß § 19 UStG.";
export const REVERSE_CHARGE_EXEMPTION = "Steuerschuldnerschaft des Leistungsempfängers / Reverse Charge.";
export const INTRA_COMMUNITY_EXEMPTION = "Steuerfreie innergemeinschaftliche Lieferung gemäß § 4 Nr. 1 Buchst. b i.V.m. § 6a UStG.";

/** One global exemption scenario prevents E/AE/K from being mixed with taxed lines.
 *  Only the two domestic S rates may differ between lines. */
export function taxForLine(line: Pick<GeneratorLine, "taxRate">, mode: GeneratorTaxMode): TaxLineConfiguration {
  if (mode === "smallBusiness") return { category: "E", rate: 0, reason: SMALL_BUSINESS_EXEMPTION };
  if (mode === "reverseCharge") return { category: "AE", rate: 0, reasonCode: "VATEX-EU-AE", reason: REVERSE_CHARGE_EXEMPTION };
  if (mode === "intraCommunity") return { category: "K", rate: 0, reasonCode: "VATEX-EU-IC", reason: INTRA_COMMUNITY_EXEMPTION };
  return { category: "S", rate: line.taxRate ?? (mode === "reduced7" ? 7 : 19) };
}

export function calculateDocumentTotals(lines: GeneratorLine[], mode: GeneratorTaxMode): CalculatedDocumentTotals {
  const lineNets = lines.map((line) => lineNet(line.quantity, line.unitNetPrice));
  const groups = new Map<string, TaxSubtotalGroup & { nets: number[] }>();
  lines.forEach((line, index) => {
    const tax = taxForLine(line, mode);
    const key = `${tax.category}|${tax.rate}|${tax.reasonCode ?? ""}`;
    const existing = groups.get(key);
    const net = lineNets[index];
    if (net === undefined) throw new RangeError("Rechnungsposition fehlt.");
    if (existing) existing.nets.push(net);
    else groups.set(key, { ...tax, taxableAmount: 0, taxAmount: 0, nets: [net] });
  });
  const subtotals = [...groups.values()].map(({ nets, ...group }) => ({
    ...group,
    taxableAmount: decToNumber(sum(nets).round(2)),
    taxAmount: decToNumber(sum(nets).times(dec(group.rate)).div(100).round(2)),
  }));
  const lineTotal = decToNumber(sum(lineNets).round(2));
  const taxTotal = decToNumber(sum(subtotals.map((subtotal) => subtotal.taxAmount)).round(2));
  const taxInclusive = decToNumber(dec(lineTotal).plus(dec(taxTotal)).round(2));
  return { lineNets, lineTotal, taxTotal, taxInclusive, payable: taxInclusive, subtotals };
}

/** Kept as the single-rate primitive for focused arithmetic tests and callers. */
export function calculateTotals(lines: Array<{ quantity: number; unitNetPrice: number }>, ratePercent: number): CalculatedTotals {
  const lineNets = lines.map((line) => lineNet(line.quantity, line.unitNetPrice));
  const lineTotal = decToNumber(sum(lineNets).round(2));
  const taxTotal = decToNumber(dec(lineTotal).times(dec(ratePercent)).div(100).round(2));
  const taxInclusive = decToNumber(dec(lineTotal).plus(dec(taxTotal)).round(2));
  return { lineNets, lineTotal, taxTotal, taxInclusive, payable: taxInclusive };
}
