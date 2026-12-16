import { afterEach, describe, expect, it, vi } from "vitest";
import { sendTelegramNotification } from "./telegram.server";

const config = { gatewayKey: "test-gateway", connectionKey: "test-connection", chatId: "123" };
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });
describe("Telegram delivery", () => {
  it("never acknowledges missing configuration", async () => {
    const fetcher = vi.fn<typeof fetch>();
    expect(await sendTelegramNotification("hello", { ...config, chatId: undefined }, fetcher)).toEqual({ ok: false, delivered: false, reason: "missing_config" });
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("uses gateway credentials and acknowledges only an accepted message", async () => {
    vi.useFakeTimers(); vi.setSystemTime(100_000);
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ ok: true, result: { message_id: 42 } }));
    expect(await sendTelegramNotification("_text_ <xml>", config, fetcher)).toEqual({ ok: true, delivered: true });
    expect(fetcher.mock.calls[0]?.[0]).toBe("https://connector-gateway.lovable.dev/telegram/sendMessage");
    const request = fetcher.mock.calls[0]?.[1];
    expect(JSON.parse(String(request?.body))).toEqual({ chat_id: "123", text: "_text_ <xml>", link_preview_options: { is_disabled: true } });
  });
  it("does not report success on HTTP errors", async () => {
    vi.useFakeTimers(); vi.setSystemTime(200_000); vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response("Unavailable", { status: 503 }));
    expect(await sendTelegramNotification("hello", config, fetcher)).toEqual({ ok: false, delivered: false, reason: "provider_error" });
  });
  it("does not report success for a rejected 200 response", async () => {
    vi.useFakeTimers(); vi.setSystemTime(300_000); vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ ok: false, description: "blocked" }));
    expect((await sendTelegramNotification("hello", config, fetcher)).delivered).toBe(false);
  });
  it("does not report success after a network error", async () => {
    vi.useFakeTimers(); vi.setSystemTime(400_000); vi.spyOn(console, "error").mockImplementation(() => undefined);
    const fetcher = vi.fn<typeof fetch>().mockRejectedValue(new Error("offline"));
    expect(await sendTelegramNotification("hello", config, fetcher)).toEqual({ ok: false, delivered: false, reason: "network_error" });
  });
});