/**
 * Browser hardening for the published hosts only. Preview and local hosts stay untouched because
 * the editor embeds the preview in a frame and development tooling needs looser script rules.
 */
const PRODUCTION_HOSTS: ReadonlySet<string> = new Set(["rechnik.de", "www.rechnik.de", "rechnik.lovable.app"]);

export const PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()";

/**
 * 'unsafe-inline' is required by the server-rendered hydration scripts and inline styles;
 * 'wasm-unsafe-eval' by the local XSD validator (xmllint-wasm). No third-party origin is allowed.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

export function isProductionHost(hostname: string): boolean {
  return PRODUCTION_HOSTS.has(hostname.toLowerCase());
}

export function securityHeadersFor(hostname: string, contentType: string | null): Record<string, string> {
  if (!isProductionHost(hostname)) return {};
  const headers: Record<string, string> = {
    "X-Frame-Options": "DENY",
    "Permissions-Policy": PERMISSIONS_POLICY,
  };
  // The full resource policy only matters for documents; every other response still refuses framing.
  headers["Content-Security-Policy"] = (contentType ?? "").toLowerCase().includes("text/html")
    ? CONTENT_SECURITY_POLICY
    : "frame-ancestors 'none'";
  return headers;
}

export function withSecurityHeaders(request: Request, response: Response): Response {
  const entries = Object.entries(securityHeadersFor(new URL(request.url).hostname, response.headers.get("content-type")));
  if (entries.length === 0) return response;
  let target = response;
  try {
    for (const [name, value] of entries) target.headers.set(name, value);
  } catch {
    // Some responses (redirects, fetched upstream responses) carry immutable headers.
    target = new Response(response.body, response);
    for (const [name, value] of entries) target.headers.set(name, value);
  }
  return target;
}
