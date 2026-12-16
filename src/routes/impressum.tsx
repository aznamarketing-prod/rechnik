import { createFileRoute, redirect } from "@tanstack/react-router";
import { REDIRECT_CACHE_CONTROL } from "@/lib/edge-redirects";

export const Route = createFileRoute("/impressum")({
  staticData: { sitemap: false },
  beforeLoad: ({ location }) => {
    throw redirect({ to: "/de/impressum", search: location.search, hash: location.hash, statusCode: 301, headers: { "Cache-Control": REDIRECT_CACHE_CONTROL } });
  },
});
