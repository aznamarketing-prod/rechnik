import { createFileRoute, redirect } from "@tanstack/react-router";
import { REDIRECT_CACHE_CONTROL } from "@/lib/edge-redirects";

export const Route = createFileRoute("/datenschutz")({
  staticData: { sitemap: false },
  beforeLoad: ({ location }) => {
    throw redirect({ to: "/de/datenschutz", search: location.search, hash: location.hash, statusCode: 301, headers: { "Cache-Control": REDIRECT_CACHE_CONTROL } });
  },
});
