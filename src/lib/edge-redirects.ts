/** Public navigation redirects only: never redirect POST bodies or auth/API requests. */
export const REDIRECT_CACHE_CONTROL = "public, max-age=86400";

const EXACT_REDIRECTS: Readonly<Record<string, string>> = {
  "/de": "/",
  "/generator": "/de/erstellen",
  "/guide": "/de/ratgeber",
  "/pricing": "/de/unterstuetzen",
  "/de/preise": "/de/unterstuetzen",
  "/journal": "/de/journal",
  "/datenschutz": "/de/datenschutz",
  "/impressum": "/de/impressum",
  "/wissen": "/de/wissen",
};

export function getEdgeRedirect(request: Request): Response | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const url = new URL(request.url);
  if (url.pathname.startsWith("/api/") || url.pathname === "/api" || url.pathname.startsWith("/_serverFn/")) return null;
  const path = url.pathname.endsWith("/") ? url.pathname.slice(0, -1) : url.pathname;
  const target = EXACT_REDIRECTS[path] ?? (url.pathname.startsWith("/wissen/") ? `/de${url.pathname}` : undefined);
  const isWww = url.hostname === "www.rechnik.de";
  if (!target && !isWww) return null;
  if (isWww) {
    url.hostname = "rechnik.de";
    url.protocol = "https:";
    url.port = "";
  }
  if (target) url.pathname = target;
  if (url.href === request.url) return null;
  return new Response(null, {
    status: 301,
    headers: { Location: url.href, "Cache-Control": REDIRECT_CACHE_CONTROL },
  });
}