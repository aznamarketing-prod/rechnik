import { describe, expect, it } from "vitest";
import { createNotificationLimiter, feedbackMailto, feedbackNotificationSchema, feedbackNotificationText } from "./notifications";

const feedback = { category: "praise", message: "Alles klappt", context_screen: "journal", trap: "", elapsedMs: 3000 };
describe("notification boundaries", () => {
  it("accepts exactly 1000 feedback characters but rejects 1001", () => {
    expect(feedbackNotificationSchema.safeParse({ ...feedback, message: "x".repeat(1000) }).success).toBe(true);
    expect(feedbackNotificationSchema.safeParse({ ...feedback, message: "x".repeat(1001) }).success).toBe(false);
  });
  it("rejects emails server-side", () => {
    expect(feedbackNotificationSchema.safeParse({ ...feedback, message: "Kontakt: max@example.de" }).success).toBe(false);
  });
  it("rejects IBANs server-side", () => {
    expect(feedbackNotificationSchema.safeParse({ ...feedback, message: "DE89 3704 0044 0532 0130 00" }).success).toBe(false);
  });
  it("rejects unknown contexts and non-string messages", () => {
    expect(feedbackNotificationSchema.safeParse({ ...feedback, context_screen: "untrusted_screen" }).success).toBe(false);
    expect(feedbackNotificationSchema.safeParse({ ...feedback, message: 123 }).success).toBe(false);
  });
  it("rejects extra fields including invoice data", () => {
    expect(feedbackNotificationSchema.safeParse({ ...feedback, invoice: "private" }).success).toBe(false);
  });
  it("preserves all accepted text without Telegram markup processing", () => {
    const message = "_*[]()~`>#+-=|{}.!\\<>&".repeat(40);
    const parsed = feedbackNotificationSchema.parse({ ...feedback, message });
    expect(feedbackNotificationText(parsed, "2026-11-25T07:04:00Z").endsWith(message)).toBe(true);
    expect(feedbackNotificationText(parsed, "2026-11-25T07:04:00Z").length).toBeLessThan(3800);
  });
  it("limits an isolate to 10 notifications per minute", () => {
    const allow = createNotificationLimiter();
    for (let n = 0; n < 10; n++) expect(allow(n * 1000)).toBe(true);
    expect(allow(10_000)).toBe(false);
    expect(allow(60_000)).toBe(true);
  });
  it("requires one second between notifications", () => {
    const allow = createNotificationLimiter();
    expect(allow(0)).toBe(true); expect(allow(999)).toBe(false); expect(allow(1000)).toBe(true);
  });
  it("caps and encodes the email body and uses the operator's requested address", () => {
    const href = feedbackMailto("Feedback & Interesse", "x".repeat(1000));
    expect(href.startsWith("mailto:info@azna-marketing.com?")).toBe(true);
    expect(new URL(href).searchParams.get("body")?.length).toBe(700);
    expect(new URL(href).searchParams.get("subject")).toBe("Feedback & Interesse");
  });
});