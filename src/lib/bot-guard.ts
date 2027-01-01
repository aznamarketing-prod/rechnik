/**
 * Layer-2 in-Worker bot filter for rechnik.de.
 * Blocks aggressive AI training, SEO, and scraper crawlers before React SSR runs,
 * while allowing search engines, live AI search fetchers, and social link previews.
 */
const AGGRESSIVE_BOT_UA_RE =
  /meta-externalagent|meta-webindexer|bytespider|amazonbot|ccbot|gptbot|claudebot|ahrefsbot|semrushbot|mj12bot|dotbot|blexbot|dataforseobot|petalbot|riverbot|keenablebot|mirendilbot|shapbot|tphotobot|pinterestbot|baiduspider|sogou/i;

export function checkBotGuard(request: Request): Response | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const { pathname } = new URL(request.url);
  if (pathname === "/robots.txt" || pathname.startsWith("/api/") || pathname.startsWith("/_serverFn/")) {
    return null;
  }
  const ua = (request.headers.get("user-agent") ?? "").trim();
  if (ua && AGGRESSIVE_BOT_UA_RE.test(ua)) {
    return new Response("Forbidden", {
      status: 403,
      headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
    });
  }
  return null;
}
