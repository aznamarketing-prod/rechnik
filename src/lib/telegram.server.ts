import { createNotificationLimiter, type NotificationResult } from "./notifications";

const allowNotification = createNotificationLimiter();
type TelegramConfig = { gatewayKey: string | undefined; connectionKey: string | undefined; chatId: string | undefined };
export async function sendTelegramNotification(text: string, config: TelegramConfig, fetcher: typeof fetch = fetch): Promise<NotificationResult> {
  const { gatewayKey, connectionKey, chatId } = config;
  if (!gatewayKey || !connectionKey || !chatId || !/^-?\d+$/.test(chatId)) return { ok: false, delivered: false, reason: "missing_config" };
  if (text.length === 0 || text.length > 3800) return { ok: false, delivered: false, reason: "provider_error" };
  if (!allowNotification(Date.now())) return { ok: false, delivered: false, reason: "rate_limited" };
  try {
    const response = await fetcher("https://connector-gateway.lovable.dev/telegram/sendMessage", {
      method: "POST",
      headers: { Authorization: `Bearer ${gatewayKey}`, "X-Connection-Api-Key": connectionKey, "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) {
      const body = await response.text();
      // Provider diagnostics only; never log the submitted message or credentials.
      console.error(`Telegram provider failed [${response.status}]: ${body}`);
      return { ok: false, delivered: false, reason: "provider_error" };
    }
    const body: unknown = await response.json();
    if (typeof body !== "object" || body === null || !("ok" in body) || body.ok !== true || !("result" in body) || typeof body.result !== "object" || body.result === null || !("message_id" in body.result) || typeof body.result.message_id !== "number") {
      console.error("Telegram did not acknowledge message delivery [200]");
      return { ok: false, delivered: false, reason: "provider_error" };
    }
    return { ok: true, delivered: true };
  } catch {
    console.error("Telegram delivery unavailable");
    return { ok: false, delivered: false, reason: "network_error" };
  }
}