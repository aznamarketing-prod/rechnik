import { describe, expect, it } from "vitest";
import { cooldownRemaining, detectPersonalData, FEEDBACK_COOLDOWN_KEY, isLikelyBot, validateFeedback } from "./feedback";

const store = (v?: string) => ({ getItem: (k: string) => (k === FEEDBACK_COOLDOWN_KEY && v !== undefined ? v : null) });

describe("anonymous feedback", () => {
  it("rejects unknown categories", () => {
    expect(validateFeedback({ category: "spam", message: "Hallo Welt", context: "journal" }).ok).toBe(false);
  });
  it("requires 3 to 1000 characters after trimming", () => {
    expect(validateFeedback({ category: "praise", message: "  ab  ", context: "journal" }).ok).toBe(false);
    expect(validateFeedback({ category: "praise", message: "x".repeat(1001), context: "journal" }).ok).toBe(false);
    expect(validateFeedback({ category: "praise", message: "x".repeat(1000), context: "journal" }).ok).toBe(true);
  });
  it("blocks e-mail addresses and IBANs in the message", () => {
    expect(detectPersonalData("schreibt mir an max@example.de")).toEqual(["email"]);
    expect(detectPersonalData("IBAN DE89 3704 0044 0532 0130 00 klappt nicht")).toEqual(["iban"]);
    expect(validateFeedback({ category: "bug_other", message: "Konto DE89370400440532013000", context: "journal" }).ok).toBe(false);
  });
  it("falls back to 'allgemein' for malformed contexts", () => {
    const r = validateFeedback({ category: "praise", message: "Super Tool", context: "Bad Context!" });
    expect(r.ok && r.value.context_screen).toBe("allgemein");
  });
  it("enforces a 60-second cooldown per tab", () => {
    expect(cooldownRemaining(store(), 100_000)).toBe(0);
    expect(cooldownRemaining(store("100000"), 130_000)).toBe(30_000);
    expect(cooldownRemaining(store("100000"), 160_000)).toBe(0);
  });
  it("drops submissions that fill the hidden trap field", () => {
    expect(isLikelyBot({ trap: "https://spam.example", openedAt: 0, now: 60_000 })).toBe(true);
  });
  it("drops submissions sent less than 3 seconds after opening", () => {
    expect(isLikelyBot({ trap: "", openedAt: 10_000, now: 12_999 })).toBe(true);
    expect(isLikelyBot({ trap: "", openedAt: 10_000, now: 13_000 })).toBe(false);
  });
});
