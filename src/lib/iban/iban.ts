/**
 * Offline IBAN check for 39 countries (SWIFT IBAN Registry Release 103, September 2026).
 * Country-specific length + BBAN structure + ISO 7064 MOD 97-10; syntax only.
 * Says nothing about account ownership or payment entitlement.
 */
// BBAN structure per SWIFT registry notation: n = digits, a = upper letters, c = alphanumeric.
const REGISTRY: Record<string, string> = {
  AD: "4n4n12c", AT: "5n11n", BE: "3n7n2n", BG: "4a4n2n8c", CH: "5n12c", CY: "3n5n16c", CZ: "4n6n10n",
  DE: "8n10n", DK: "4n9n1n", EE: "2n14n", ES: "4n4n1n1n10n", FI: "3n11n", FR: "5n5n11c2n", GB: "4a6n8n",
  GI: "4a15c", GR: "3n4n16c", HR: "7n10n", HU: "3n4n1n15n1n", IE: "4a6n8n", IS: "4n2n6n10n", IT: "1a5n5n12c",
  LI: "5n12c", LT: "5n11n", LU: "3n13c", LV: "4a13c", MC: "5n5n11c2n", MT: "4a5n18c", NL: "4a10n", NO: "4n6n1n",
  PL: "8n16n", PT: "4n4n11n2n", RO: "4a16c", SE: "3n16n1n", SI: "5n8n2n", SK: "4n6n10n", SM: "1a5n5n12c",
  VA: "3n15n", TR: "5n1n16c", UA: "6n19c",
};
const CLASS: Record<string, string> = { n: "[0-9]", a: "[A-Z]", c: "[A-Z0-9]" };
const PATTERNS = Object.fromEntries(
  Object.entries(REGISTRY).map(([cc, spec]) => {
    let length = 4;
    const body = [...spec.matchAll(/(\d+)([nac])/g)].map(([, count, kind]) => {
      length += Number(count);
      return `${CLASS[kind as string]}{${count}}`;
    }).join("");
    return [cc, { length, re: new RegExp(`^${cc}[0-9]{2}${body}$`) }];
  }),
);

export const normalizeIban = (value: string) => value.replace(/\s+/g, "").toUpperCase();

export function mod97(iban: string): boolean {
  if (!/^[A-Z0-9]+$/.test(iban)) return false;
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  let remainder = 0;
  for (const ch of rearranged) {
    const v = ch >= "A" ? ch.charCodeAt(0) - 55 : ch.charCodeAt(0) - 48;
    remainder = (remainder * (v > 9 ? 100 : 10) + v) % 97;
  }
  return remainder === 1;
}

export type IbanIssue = "UNSUPPORTED_COUNTRY" | "WRONG_LENGTH" | "BBAN_FORMAT" | "CHECKSUM";
export function checkIban(raw: string): { valid: true } | { valid: false; issue: IbanIssue } {
  const iban = normalizeIban(raw);
  const entry = PATTERNS[iban.slice(0, 2)];
  if (!entry) return { valid: false, issue: "UNSUPPORTED_COUNTRY" };
  if (iban.length !== entry.length) return { valid: false, issue: "WRONG_LENGTH" };
  if (!entry.re.test(iban)) return { valid: false, issue: "BBAN_FORMAT" };
  if (!mod97(iban)) return { valid: false, issue: "CHECKSUM" };
  return { valid: true };
}
