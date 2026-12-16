import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { STATIC_ARTICLES } from "@/lib/wissen/static-articles";
import { sitemapStaticPaths } from "@/lib/sitemap";

const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
type Head = {
  meta?: { title?: string; name?: string; property?: string; content?: string }[];
  links?: { rel?: string; href?: string }[];
};

function getHead(routeId: string, loaderData?: unknown): Head {
  const route = Object.values(router.routesById).find((entry) => entry.id === routeId);
  expect(route, routeId).toBeDefined();
  const head = route?.options.head;
  expect(head, `${routeId} needs its own head`).toBeTypeOf("function");
  return Reflect.apply(head!, undefined, [{ params: {}, loaderData, matches: [] }]) ?? {};
}

describe("route metadata ownership", () => {
  it("keeps page-specific listing/social metadata and canonical links out of the root", () => {
    const root = getHead("__root__");
    expect(root.meta?.some((entry) => entry.title || entry.name === "description" ||
      entry.property === "og:title" || entry.property === "og:description")).toBe(false);
    expect(root.links?.some((entry) => entry.rel === "canonical")).toBe(false);
    expect(root.meta).toContainEqual({ property: "og:site_name", content: "Rechnik" });
  });

  it("gives every sitemap page unique listing/social copy and a self-referencing canonical and og:url", () => {
    const pages = sitemapStaticPaths(router).map((path) => ({
      path, head: getHead(router.matchRoutes(path).at(-1)!.routeId),
    }));
    for (const article of STATIC_ARTICLES.filter((entry) => entry.is_published)) {
      pages.push({ path: `/de/wissen/${encodeURIComponent(article.slug)}`, head: getHead("/de/wissen/$slug", article) });
    }
    expect(pages.length).toBeGreaterThan(0);
    for (const field of ["title", "description", "og:title", "og:description"]) {
      const values = pages.map(({ path, head }) => {
        const entry = head.meta?.find((item) => field === "title" ? item.title : item.name === field || item.property === field);
        const value = field === "title" ? entry?.title : entry?.content;
        expect(value?.trim(), `${path}: ${field}`).toBeTruthy();
        return value;
      });
      expect(new Set(values).size, `${field} must be page-specific`).toBe(pages.length);
    }
    for (const { path, head } of pages) {
      const url = `https://rechnik.de${path}`;
      expect(head.links?.filter((entry) => entry.rel === "canonical"), path).toEqual([{ rel: "canonical", href: url }]);
      expect(head.meta?.filter((entry) => entry.property === "og:url"), path).toEqual([{ property: "og:url", content: url }]);
      expect(head.meta?.some((entry) => entry.name === "robots" && entry.content?.includes("noindex")), path).toBe(false);
    }
  });

  it("marks unavailable knowledge content noindex without article metadata", () => {
    const head = getHead("/de/wissen/$slug");
    expect(head.meta).toContainEqual({ name: "robots", content: "noindex" });
    expect(head.links?.some((entry) => entry.rel === "canonical")).not.toBe(true);
    expect(head.meta?.some((entry) => entry.property === "og:title")).not.toBe(true);
  });
});