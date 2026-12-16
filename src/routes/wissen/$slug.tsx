import { createFileRoute, redirect } from "@tanstack/react-router";
import { REDIRECT_CACHE_CONTROL } from "@/lib/edge-redirects";

export const Route = createFileRoute("/wissen/$slug")({
  staticData: { sitemap: false },
  beforeLoad: ({ location, params }) => {
    throw redirect({
      to: "/de/wissen/$slug",
      params: { slug: params.slug },
      search: location.search,
      hash: location.hash,
      statusCode: 301,
      headers: { "Cache-Control": REDIRECT_CACHE_CONTROL },
    });
  },
});
