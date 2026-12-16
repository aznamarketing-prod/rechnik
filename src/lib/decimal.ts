import Big from "big.js";

/** Isolated decimal constructor: never mutates the shared Big defaults of other consumers.
 *  Half-up = away from zero on ties; division keeps 20 decimals, so multiply before dividing. */
export const Dec = Big();
Dec.RM = Big.roundHalfUp;
Dec.DP = 20;
export type Decimal = InstanceType<typeof Dec>;

/** Exact decimal of the shortest round-trip text of a finite number (what the user typed or the XML stated). */
export function dec(value: number): Decimal {
  if (!Number.isFinite(value)) throw new RangeError("Nicht endlicher Betrag.");
  return new Dec(value);
}
/** Number without negative zero. */
export const decToNumber = (value: Decimal): number => {
  const n = Number(value.toString());
  return Object.is(n, -0) ? 0 : n;
};
/** Fixed text without "-0.00". */
export const decToFixed = (value: Decimal, digits: number): string => {
  const text = value.round(digits).toFixed(digits);
  return /^-0(?:\.0+)?$/.test(text) ? text.slice(1) : text;
};
