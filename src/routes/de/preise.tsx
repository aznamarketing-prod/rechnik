import { createFileRoute, redirect } from "@tanstack/react-router";
import { REDIRECT_CACHE_CONTROL } from "@/lib/edge-redirects";

/** Former pricing page. Rechnik has no paid tiers; the address stays as a permanent redirect. */
export const Route = createFileRoute("/de/preise")({
  staticData: { sitemap: false },
  beforeLoad: ({ location }) => {
    throw redirect({ to: "/de/unterstuetzen", search: location.search, hash: location.hash, statusCode: 301, headers: { "Cache-Control": REDIRECT_CACHE_CONTROL } });
  },
});
