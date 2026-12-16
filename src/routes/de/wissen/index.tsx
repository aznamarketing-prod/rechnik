import { createFileRoute, Link } from "@tanstack/react-router";
import { breadcrumbNode, collectionPageNode, ldScript } from "@/lib/seo/structured-data";
import { PageHeader } from "@/components/layout/AppShell";
import { listPublished, type SeoEntry } from "@/lib/seo-content";

export const Route = createFileRoute("/de/wissen/")({
  staticData: { sitemap: true },
  loader: () => listPublished(),
  head: ({ loaderData }) => ({
    meta: [
      { title: "E-Rechnung Wissen & Glossar | Rechnik" },
      { name: "description", content: "Verständliche Ratgeber und Begriffe rund um XRechnung, ZUGFeRD und E-Rechnungspflicht für kleine Betriebe." },
      { property: "og:title", content: "Wissen & Glossar zur E-Rechnung" },
      { property: "og:description", content: "Ratgeber und Begriffe zu XRechnung, ZUGFeRD und E-Rechnungspflicht." },
      { property: "og:url", content: "https://rechnik.de/de/wissen" }, { property: "og:type", content: "website" },
      { property: "og:image", content: "https://rechnik.de/og-image.png" }, { property: "og:image:width", content: "1200" }, { property: "og:image:height", content: "630" }, { name: "twitter:image", content: "https://rechnik.de/og-image.png" }, { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://rechnik.de/de/wissen" }],
    scripts: [ldScript([
      collectionPageNode({
        name: "Wissen & Glossar zur E-Rechnung",
        path: "/de/wissen",
        description: "Ratgeber und Begriffe zu XRechnung, ZUGFeRD und E-Rechnungspflicht für kleine Betriebe.",
        items: (loaderData ?? []).map((e) => ({ name: e.title, path: `/de/wissen/${encodeURIComponent(e.slug)}` })),
      }),
      breadcrumbNode([["Wissen & Glossar", "/de/wissen"]]),
    ])],
  }),
  component: WissenIndex,
});

function List({ title, items }: { title: string; items: SeoEntry[] }) {
  if (!items.length) return null;
  return (
    <section className="mb-8">
      <h2 className="mb-3 font-semibold text-foreground">{title}</h2>
      <ul className="grid gap-3 md:grid-cols-2">
        {items.map((e) => (
          <li key={e.id} className="rounded-lg border border-border bg-card p-4">
            <Link to="/de/wissen/$slug" params={{ slug: e.slug }} className="font-medium text-foreground hover:underline">{e.title}</Link>
            {e.summary && <p className="mt-1 text-sm text-muted-foreground">{e.summary}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function WissenIndex() {
  const items = Route.useLoaderData();
  return (
    <div>
      <PageHeader title="Wissen" subtitle="Ratgeber und Begriffe rund um die E-Rechnung – einfach erklärt." />
      {!items.length && <p className="text-sm text-muted-foreground">Hier erscheinen bald Ratgeber und Glossar-Einträge.</p>}
      <List title="Ratgeber" items={items.filter((e) => e.type === "article")} />
      <List title="Glossar" items={items.filter((e) => e.type === "glossary")} />
    </div>
  );
}
