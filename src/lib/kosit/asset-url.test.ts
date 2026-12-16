import { describe, expect, it, vi } from "vitest";
import { loadWorkerRuntime, resolveDocumentBaseUrl, toAbsoluteUrl } from "./asset-url";

describe("validation asset URLs", () => {
  it.each([
    ["https://rechnik.de/", "https://rechnik.de/zugferd/2026-11-pinned/manifest.json"],
    ["https://rechnik.de/app/", "https://rechnik.de/app/zugferd/2026-11-pinned/manifest.json"],
    ["https://rechnik.de/app", "https://rechnik.de/app/zugferd/2026-11-pinned/manifest.json"],
  ])("resolves a pinned manifest at %s", (base, expected) => {
    expect(toAbsoluteUrl("/zugferd/2026-11-pinned/manifest.json", base)).toBe(expected);
  });
  it.each(["kosit/v2026-08-31/engine/SaxonJS2.rt.js", "peppol/3.0.22/manifest.json", "zugferd/2026-11-pinned/extended/rules.sef.json.asset.json"])("resolves %s under the app path", (path) => {
    expect(toAbsoluteUrl(`/${path}`, "https://rechnik.de/app/")).toBe(`https://rechnik.de/app/${path}`);
  });
  it("preserves external HTTPS assets", () => {
    expect(toAbsoluteUrl("https://assets.lovable.dev/rule.json", "https://rechnik.de/")).toBe("https://assets.lovable.dev/rule.json");
  });
  it("makes protocol-relative assets absolute for blob-worker fetch", () => {
    expect(toAbsoluteUrl("//cdn.example.com/asset.json", "https://rechnik.de/app/")).toBe("https://cdn.example.com/asset.json");
  });
  it.each(["", "null", "blob:https://rechnik.de/id", "file:///tmp/"])("rejects an unusable base %s", (base) => {
    expect(() => toAbsoluteUrl("/manifest.json", base)).toThrow();
  });
  it.each(["javascript:alert(1)", "data:text/plain,abc", "blob:https://rechnik.de/id"])("rejects non-HTTP assets %s", (url) => {
    expect(() => toAbsoluteUrl(url, "https://rechnik.de/")).toThrow();
  });
  it("derives the configured root base from the hosting document", () => {
    expect(resolveDocumentBaseUrl()).toBe(new URL("/", document.baseURI).href);
  });
  it("does not mistake a nested page URL for the app base", () => {
    const spy = vi.spyOn(document, "baseURI", "get").mockReturnValue("https://rechnik.de/de/pruefen");
    try {
      expect(resolveDocumentBaseUrl()).toBe("https://rechnik.de/");
    } finally { spy.mockRestore(); }
  });
  it("honours a configured app subpath on nested pages", () => {
    const spy = vi.spyOn(document, "baseURI", "get").mockReturnValue("https://rechnik.de/app/de/pruefen");
    vi.stubEnv("BASE_URL", "/app/");
    try {
      expect(resolveDocumentBaseUrl()).toBe("https://rechnik.de/app/");
    } finally { spy.mockRestore(); vi.unstubAllEnvs(); }
  });
});

describe("Saxon runtime loader", () => {
  const url = "https://rechnik.de/kosit/v2026-08-31/engine/SaxonJS2.rt.js";
  it("uses importScripts in a classic worker", async () => {
    const classic = vi.fn();
    const module = vi.fn(async () => undefined);
    await loadWorkerRuntime(url, classic, module);
    expect(classic).toHaveBeenCalledWith(url);
    expect(module).not.toHaveBeenCalled();
  });
  it("handles the importScripts function exposed by module workers", async () => {
    const module = vi.fn(async () => undefined);
    await loadWorkerRuntime(url, () => { throw new TypeError("Module scripts don't support importScripts()."); }, module);
    expect(module).toHaveBeenCalledWith(url);
  });
  it("uses dynamic import when importScripts is absent", async () => {
    const module = vi.fn(async () => undefined);
    await loadWorkerRuntime(url, undefined, module);
    expect(module).toHaveBeenCalledWith(url);
  });
  it.each([new Error("Network error"), new SyntaxError("Broken script"), new TypeError("Other failure")])("does not mask script loading errors: %s", async (error) => {
    const module = vi.fn(async () => undefined);
    await expect(loadWorkerRuntime(url, () => { throw error; }, module)).rejects.toBe(error);
    expect(module).not.toHaveBeenCalled();
  });
});