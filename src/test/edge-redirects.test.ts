import { describe, expect, it } from "vitest";
import { getEdgeRedirect } from "@/lib/edge-redirects";

describe("early public redirects", () => {
  it.each([
    ["/de", "/"], ["/de/", "/"],
    ["/generator", "/de/erstellen"], ["/generator/", "/de/erstellen"],
    ["/guide", "/de/ratgeber"], ["/pricing", "/de/unterstuetzen"], ["/de/preise", "/de/unterstuetzen"],
    ["/journal", "/de/journal"], ["/datenschutz", "/de/datenschutz"],
    ["/impressum", "/de/impressum"], ["/wissen", "/de/wissen"],
    ["/wissen/", "/de/wissen"], ["/wissen/test", "/de/wissen/test"],
  ])("maps %s directly to %s and retains queries", (from, to) => {
    const response = getEdgeRedirect(new Request(`https://rechnik.de${from}?a=1&a=2&utm_source=test`));
    expect(response?.status).toBe(301);
    expect(response?.headers.get("Location")).toBe(`https://rechnik.de${to}?a=1&a=2&utm_source=test`);
    expect(response?.headers.get("Cache-Control")).toBe("public, max-age=86400");
  });
  it("combines www and /de in one redirect", () => {
    const response = getEdgeRedirect(new Request("https://www.rechnik.de/de?ref=xyz"));
    expect(response?.headers.get("Location")).toBe("https://rechnik.de/?ref=xyz");
    expect(getEdgeRedirect(new Request("https://rechnik.de/?ref=xyz"))).toBeNull();
  });
  it("canonicalizes a public www page without changing its path", () => {
    expect(getEdgeRedirect(new Request("https://www.rechnik.de/de/pruefen"))?.headers.get("Location")).toBe("https://rechnik.de/de/pruefen");
  });
  it.each(["/", "/de/pruefen", "/de/wissen/test", "/pricing-other"])("does not redirect %s on apex or preview", (path) => {
    expect(getEdgeRedirect(new Request(`https://rechnik.de${path}`))).toBeNull();
    expect(getEdgeRedirect(new Request(`http://localhost:8080${path}`))).toBeNull();
  });
  it("retains the preview origin for legacy paths", () => {
    expect(getEdgeRedirect(new Request("http://localhost:8080/de"))?.headers.get("Location")).toBe("http://localhost:8080/");
  });
  it("supports HEAD", () => {
    expect(getEdgeRedirect(new Request("https://rechnik.de/de", { method: "HEAD" }))?.status).toBe(301);
  });
  it.each(["POST", "PUT", "PATCH", "DELETE"])("never redirects %s requests", (method) => {
    expect(getEdgeRedirect(new Request("https://www.rechnik.de/de", { method }))).toBeNull();
  });
  it.each(["/api", "/api/public/callback", "/_serverFn/abc"])("does not canonicalize protected transport %s", (path) => {
    expect(getEdgeRedirect(new Request(`https://www.rechnik.de${path}`))).toBeNull();
  });
});