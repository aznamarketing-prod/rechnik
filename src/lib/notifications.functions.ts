import { createServerFn } from "@tanstack/react-start";
import { feedbackNotificationSchema, feedbackNotificationText, type NotificationResult } from "./notifications";
import { isLikelyBot } from "./feedback";

export const notifyFeedbackFn = createServerFn({ method: "POST" })
  .inputValidator((raw: unknown) => feedbackNotificationSchema.parse(raw))
  .handler(async ({ data }): Promise<NotificationResult> => {
    if (isLikelyBot({ trap: data.trap, openedAt: 0, now: data.elapsedMs })) return { ok: false, delivered: false, reason: "bot" };
    const { sendTelegramNotification } = await import("./telegram.server");
    return sendTelegramNotification(feedbackNotificationText(data, new Date().toISOString()), {
      gatewayKey: process.env["LOVABLE_API_KEY"], connectionKey: process.env["TELEGRAM_API_KEY"], chatId: process.env["RECHNIK_TELEGRAM_CHAT_ID"],
    });
  });
