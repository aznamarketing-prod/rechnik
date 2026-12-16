import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { sitemapStaticPaths, sitemapXML } from "./sitemap";
import { ADMIN_PATH } from "./site";

const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

describe("sitemap", () => {
  const paths = sitemapStaticPaths(router);

  it("lists the public German pages", () => {
    for (const p of ["/", "/de/pruefen", "/de/erstellen", "/de/journal", "/de/ratgeber", "/de/unterstuetzen", "/de/wissen", "/de/impressum", "/de/datenschutz", "/de/e-rechnungspflicht", "/de/pflichtangaben", "/de/erste-schritte"]) {
      expect(paths.map((x) => x.replace(/\/$/, "") || "/")).toContain(p);
    }
  });

  it("never lists the login page, the old /admin address or redirect-only legacy URLs", () => {
    expect(paths.some((p) => p.startsWith(ADMIN_PATH))).toBe(false);
    expect(paths).not.toContain("/admin");
    for (const legacy of ["/de", "/de/", "/generator", "/guide", "/pricing", "/de/preise", "/journal", "/impressum", "/datenschutz", "/wissen"]) {
      expect(paths).not.toContain(legacy);
    }
  });

  it("emits only loc/lastmod (no priority or changefreq)", () => {
    const xml = sitemapXML("https://rechnik.de", [{ path: "/" }, { path: "/de/wissen/x", lastmod: "2026-11-01T00:00:00Z" }]);
    expect(xml).toContain("<loc>https://rechnik.de/</loc>");
    expect(xml).toContain("<lastmod>2026-11-01T00:00:00Z</lastmod>");
    expect(xml).not.toMatch(/priority|changefreq/);
  });
});
