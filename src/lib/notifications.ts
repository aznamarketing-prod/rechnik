import { z } from "zod";
import "@/lib/zod-jitless";
import { FEEDBACK_CATEGORIES, detectPersonalData, categoryLabel, contextLabel, FEEDBACK_MAX_LENGTH, FEEDBACK_MIN_LENGTH } from "./feedback";

const contexts = ["allgemein", "journal", "pruefen_bericht", "pflicht_check", "erstellen_download", "erstellen_schritt_1", "erstellen_schritt_2", "erstellen_schritt_3", "erstellen_schritt_4"] as const;
const categoryValues = FEEDBACK_CATEGORIES.map((c) => c.value);
export const feedbackNotificationSchema = z.object({
  category: z.string().refine((v) => categoryValues.some((c) => c === v)),
  message: z.string().max(FEEDBACK_MAX_LENGTH).trim().min(FEEDBACK_MIN_LENGTH).refine((v) => detectPersonalData(v).length === 0, "Bitte keine E-Mail-Adressen oder IBANs eintragen."),
  context_screen: z.enum(contexts),
  trap: z.string().max(200).default(""),
  elapsedMs: z.number().finite().min(0).max(86_400_000),
}).strict();
export type NotificationResult = { ok: true; delivered: true } | { ok: false; delivered: false; reason: "missing_config" | "provider_error" | "network_error" | "rate_limited" | "bot" };

// Plain text, no Telegram parse_mode: arbitrary punctuation cannot break formatting.
// Preserve the entire accepted message instead of silently truncating feedback.
export function feedbackNotificationText(data: z.infer<typeof feedbackNotificationSchema>, timestamp: string): string {
  return ["Rechnik – Neues Feedback", `Art: ${categoryLabel(data.category)}`, `Bereich: ${contextLabel(data.context_screen)}`, `Zeit: ${timestamp}`, "", data.message].join("\n");
}
export const FEEDBACK_EMAIL = "info@azna-marketing.com";
export function feedbackMailto(subject: string, body: string): string {
  return `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject.slice(0, 120))}&body=${encodeURIComponent(Array.from(body).slice(0, 700).join(""))}`;
}

/** Best effort per-isolate limit, not a distributed anti-abuse guarantee. No IPs stored. */
export function createNotificationLimiter() {
  let history: number[] = [];
  return (now: number): boolean => {
    history = history.filter((t) => now - t < 60_000);
    const last = history.at(-1);
    if (history.length >= 10 || (last !== undefined && now - last < 1000)) return false;
    history.push(now);
    return true;
  };
}