import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/layout/AppShell";

export const Route = createFileRoute("/intern-z9k2m7")({
  staticData: { sitemap: false },
  ssr: false,
  headers: () => ({ "X-Robots-Tag": "noindex, nofollow, noarchive" }),
  head: () => ({
    meta: [
      { title: "Verwaltung – Rechnik" },
      { name: "description", content: "Interner Verwaltungsbereich von Rechnik." },
      { property: "og:title", content: "Verwaltung – Rechnik" },
      { property: "og:description", content: "Interner Verwaltungsbereich." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow, noarchive" },
    ],
  }),
  component: () => <PageHeader title="Verwaltung pausiert" subtitle="Die Verwaltung ist derzeit nicht verfügbar. Vorhandene Daten bleiben für eine spätere Reaktivierung erhalten." />,
});
