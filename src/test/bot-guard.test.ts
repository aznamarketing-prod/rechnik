import { describe, expect, it } from "vitest";
import { checkBotGuard } from "@/lib/bot-guard";

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function req(path: string, ua: string, method = "GET") {
  return new Request(`https://rechnik.de${path}`, {
    method,
    headers: { "user-agent": ua },
  });
}

describe("bot-guard", () => {
  it.each([
    "meta-externalagent/1.1",
    "Meta-ExternalAgent/1.1",
    "Bytespider",
    "Amazonbot/0.1",
    "CCBot/2.0",
    "GPTBot/1.0",
    "ClaudeBot/1.0",
    "AhrefsBot/7.0",
    "SemrushBot/7~bl",
    "Pinterestbot/1.0",
    "Baiduspider/2.0",
  ])("blocks aggressive crawler %s", (ua) => {
    expect(checkBotGuard(req("/de/wissen", ua))?.status).toBe(403);
  });

  it.each([
    "Googlebot/2.1 (+http://www.google.com/bot.html)",
    "bingbot/2.0",
    "Applebot/0.1",
    "DuckDuckBot/1.1",
    "OAI-SearchBot/1.0",
    "ChatGPT-User/1.0",
    "Claude-SearchBot/1.0",
    "Claude-User/1.0",
    "PerplexityBot/1.0",
    "Perplexity-User/1.0",
    "facebookexternalhit/1.1",
    BROWSER_UA,
  ])("allows %s", (ua) => {
    expect(checkBotGuard(req("/", ua))).toBeNull();
    expect(checkBotGuard(req("/de/erstellen", ua))).toBeNull();
  });

  it("exempts /robots.txt, /api/*, and POST", () => {
    expect(checkBotGuard(req("/robots.txt", "meta-externalagent/1.1"))).toBeNull();
    expect(checkBotGuard(req("/api/health", "meta-externalagent/1.1"))).toBeNull();
    expect(checkBotGuard(req("/de/erstellen", "meta-externalagent/1.1", "POST"))).toBeNull();
  });
});
