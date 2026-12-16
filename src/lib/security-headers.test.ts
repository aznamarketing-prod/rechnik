import { describe, expect, it } from "vitest";
import { CONTENT_SECURITY_POLICY, securityHeadersFor, withSecurityHeaders } from "./security-headers";

describe("security headers", () => {
  it("forbids framing and third-party origins on the published hosts", () => {
    for (const host of ["rechnik.de", "www.rechnik.de", "rechnik.lovable.app"]) {
      const headers = securityHeadersFor(host, "text/html; charset=utf-8");
      expect(headers["X-Frame-Options"]).toBe("DENY");
      expect(headers["Content-Security-Policy"]).toBe(CONTENT_SECURITY_POLICY);
    }
    expect(CONTENT_SECURITY_POLICY).toContain("frame-ancestors 'none'");
    expect(CONTENT_SECURITY_POLICY).toContain("object-src 'none'");
    expect(CONTENT_SECURITY_POLICY).not.toMatch(/https?:|\*|'unsafe-eval'/);
  });

  it("only sends the framing rule with non-document responses", () => {
    expect(securityHeadersFor("rechnik.de", "application/json")["Content-Security-Policy"]).toBe("frame-ancestors 'none'");
    expect(securityHeadersFor("rechnik.de", null)["Content-Security-Policy"]).toBe("frame-ancestors 'none'");
  });

  it("leaves preview and local hosts untouched so the editor can embed them", () => {
    for (const host of ["localhost", "id-preview--29ed7f0e-9fce-4f5c-844f-c65a454941cd.lovable.app", "evil-rechnik.de"]) {
      expect(securityHeadersFor(host, "text/html")).toEqual({});
    }
    const response = new Response("ok", { headers: { "content-type": "text/html" } });
    expect(withSecurityHeaders(new Request("http://localhost:8080/"), response)).toBe(response);
  });

  it("adds the headers to immutable redirect responses", () => {
    const redirect = Response.redirect("https://rechnik.de/", 301);
    const hardened = withSecurityHeaders(new Request("https://www.rechnik.de/"), redirect);
    expect(hardened.status).toBe(301);
    expect(hardened.headers.get("location")).toBe("https://rechnik.de/");
    expect(hardened.headers.get("x-frame-options")).toBe("DENY");
    expect(hardened.headers.get("content-security-policy")).toBe("frame-ancestors 'none'");
  });
});
