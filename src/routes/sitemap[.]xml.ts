import { createFileRoute } from "@tanstack/react-router";
import { getRouterInstance } from "@tanstack/react-start";
import { isSitemapRouteIncluded, sitemapPathForLocation, sitemapStaticPaths, sitemapXML, type SitemapEntry } from "@/lib/sitemap";
import { SITE_URL } from "@/lib/site";
import { STATIC_ARTICLES } from "@/lib/wissen/static-articles";

const BASE_URL = SITE_URL;
const KNOWLEDGE_ROUTE_ID = "/de/wissen/$slug";

export const Route = createFileRoute("/sitemap.xml")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () => {
        const router = await getRouterInstance();
        const entries: SitemapEntry[] = sitemapStaticPaths(router).map((path) => ({ path }));

        if (isSitemapRouteIncluded(router.routesById[KNOWLEDGE_ROUTE_ID])) {
          for (const row of STATIC_ARTICLES) {
            if (!row.is_published) continue;
            const location = router.buildLocation({
              to: "/de/wissen/$slug", params: { slug: row.slug }, search: () => ({}), hash: "",
            });
            const path = sitemapPathForLocation(router, location, KNOWLEDGE_ROUTE_ID);
            if (path) entries.push({ path, lastmod: row.updated_at });
          }
        }

        if (entries.length === 0) {
          return new Response("No pages are included in this sitemap.", { status: 404, headers: { "Cache-Control": "no-store" } });
        }
        return new Response(sitemapXML(BASE_URL, entries), {
          headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});
