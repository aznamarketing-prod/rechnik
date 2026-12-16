// Anonymous feedback: pure helpers (no network, no storage access beyond the passed Storage).
export const FEEDBACK_CATEGORIES = [
  { value: "praise", label: "Lob & Zufriedenheit", hint: "Hat reibungslos funktioniert" },
  { value: "validation_issue", label: "Prüfergebnis unklar / Fehlalarm", hint: "Eine Meldung verstehe ich nicht oder halte sie für falsch" },
  { value: "generator_issue", label: "Problem beim Erstellen", hint: "Ein Betrag, Steuerfeld oder Schritt verhält sich unerwartet" },
  { value: "missing_feature", label: "Funktionswunsch", hint: "Mir fehlt eine Funktion oder Rechnungsart" },
  { value: "bug_other", label: "Sonstiges", hint: "Allgemeine Rückmeldung oder Darstellungsfehler" },
] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number]["value"];

export const FEEDBACK_MIN_LENGTH = 3;
export const FEEDBACK_MAX_LENGTH = 1000;
export const FEEDBACK_COOLDOWN_MS = 60_000;
export const FEEDBACK_COOLDOWN_KEY = "rechnik_feedback_last";

const CONTEXT_RE = /^[a-z0-9_]{1,40}$/;
const EMAIL_RE = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const IBAN_RE = /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]){11,30}\b/i;

export function isFeedbackCategory(value: string): value is FeedbackCategory {
  return FEEDBACK_CATEGORIES.some((c) => c.value === value);
}

export function categoryLabel(value: string): string {
  return FEEDBACK_CATEGORIES.find((c) => c.value === value)?.label ?? value;
}

export function contextLabel(context: string): string {
  const step = /^erstellen_schritt_(\d)$/.exec(context);
  if (step) return `Rechnung erstellen – Schritt ${step[1]}`;
  const labels: Record<string, string> = {
    erstellen_download: "Rechnung erstellen – nach dem Download",
    pruefen_bericht: "Rechnung prüfen – Ergebnis",
    journal: "Journal",
    pflicht_check: "E-Rechnungspflicht-Check",
    allgemein: "Allgemein",
  };
  return labels[context] ?? context;
}

/** Kinds of personal data detected in free text; submission is blocked while any are present. */
export function detectPersonalData(text: string): Array<"email" | "iban"> {
  const found: Array<"email" | "iban"> = [];
  if (EMAIL_RE.test(text)) found.push("email");
  if (IBAN_RE.test(text)) found.push("iban");
  return found;
}

export type FeedbackInput = { category: string; message: string; context: string };
export type FeedbackValidation =
  | { ok: true; value: { category: FeedbackCategory; message: string; context_screen: string } }
  | { ok: false; error: string };

export function validateFeedback(input: FeedbackInput): FeedbackValidation {
  if (!isFeedbackCategory(input.category)) return { ok: false, error: "Bitte wählen Sie eine Art des Feedbacks." };
  const message = input.message.trim();
  if (message.length < FEEDBACK_MIN_LENGTH) return { ok: false, error: `Bitte schreiben Sie mindestens ${FEEDBACK_MIN_LENGTH} Zeichen.` };
  if (message.length > FEEDBACK_MAX_LENGTH) return { ok: false, error: `Bitte höchstens ${FEEDBACK_MAX_LENGTH} Zeichen.` };
  if (detectPersonalData(message).length) return { ok: false, error: "Bitte entfernen Sie E-Mail-Adressen, IBANs oder lange Nummern – das Feedback soll anonym bleiben." };
  return { ok: true, value: { category: input.category, message, context_screen: CONTEXT_RE.test(input.context) ? input.context : "allgemein" } };
}

/** Milliseconds until the next submission is allowed in this tab (sessionStorage only). */
export function cooldownRemaining(storage: Pick<Storage, "getItem"> | null, now: number): number {
  const last = Number(storage?.getItem(FEEDBACK_COOLDOWN_KEY) ?? NaN);
  if (!Number.isFinite(last) || last > now) return 0;
  return Math.max(0, FEEDBACK_COOLDOWN_MS - (now - last));
}

export function markFeedbackSent(storage: Pick<Storage, "setItem"> | null, now: number): void {
  try { storage?.setItem(FEEDBACK_COOLDOWN_KEY, String(now)); } catch { /* storage unavailable */ }
}

/** Humans need a few seconds to pick a type and write a message; scripts submit almost instantly. */
export const FEEDBACK_MIN_FILL_MS = 3000;

/**
 * Privacy-neutral bot check: a hidden trap field humans never see, plus the time since the
 * dialog opened (kept only in memory). No cookies, fingerprinting or third-party services.
 */
export function isLikelyBot(input: { trap: string; openedAt: number; now: number }): boolean {
  if (input.trap.trim() !== "") return true;
  return input.now - input.openedAt < FEEDBACK_MIN_FILL_MS;
}
