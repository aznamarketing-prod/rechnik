import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { breadcrumbNode, definedTermNode, ldScript, techArticleNode } from "@/lib/seo/structured-data";
import { getPublished } from "@/lib/seo-content";
import { ArticleBody } from "@/components/ArticleBody";

export const Route = createFileRoute("/de/wissen/$slug")({
  staticData: { sitemap: true },
  loader: async ({ params }) => {
    const entry = await getPublished(params.slug);
    if (!entry) throw notFound();
    return entry;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Nicht gefunden – Rechnik" }, { name: "robots", content: "noindex" }] };
    const desc = loaderData.meta_description ?? loaderData.summary ?? "";
    const path = `/de/wissen/${encodeURIComponent(loaderData.slug)}`;
    const main = loaderData.type === "glossary"
      ? definedTermNode({ name: loaderData.title, path, description: desc })
      : techArticleNode({ headline: loaderData.title, path, description: desc, dateModified: loaderData.updated_at });
    return {
      meta: [
        { title: `${loaderData.title} – Rechnik Wissen` },
        { name: "description", content: desc },
        { property: "og:title", content: loaderData.title },
        { property: "og:description", content: desc },
        { property: "og:url", content: `https://rechnik.de${path}` }, { property: "og:type", content: "article" },
        { property: "og:image", content: "https://rechnik.de/og-image.png" }, { property: "og:image:width", content: "1200" }, { property: "og:image:height", content: "630" }, { name: "twitter:image", content: "https://rechnik.de/og-image.png" }, { name: "twitter:card", content: "summary_large_image" },
      ],
      links: [{ rel: "canonical", href: `https://rechnik.de${path}` }],
      scripts: [ldScript([main, breadcrumbNode([["Wissen & Glossar", "/de/wissen"], [loaderData.title, path]])])],
    };
  },
  notFoundComponent: () => (
    <div className="text-sm text-muted-foreground">Dieser Beitrag existiert nicht. <Link to="/de/wissen" className="underline">Zur Übersicht</Link></div>
  ),
  component: Article,
});

function Article() {
  const e = Route.useLoaderData();
  return (
    <article className="mx-auto max-w-2xl">
      <Link to="/de/wissen" className="text-sm text-muted-foreground hover:underline">← Wissen</Link>
      <p className="mt-4 text-xs uppercase tracking-wide text-primary">{e.type === "glossary" ? "Glossar" : "Ratgeber"}</p>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight text-foreground">{e.title}</h1>
      {e.summary && <p className="mt-3 text-muted-foreground">{e.summary}</p>}
      <ArticleBody content={e.content} />
      <div className="mt-10 flex flex-wrap gap-3 border-t pt-6 text-sm">
        <Link to="/de/e-rechnungspflicht" className="rounded-md border px-3 py-2 hover:bg-muted">Pflicht-Check starten</Link>
        <Link to="/de/pruefen" className="rounded-md border px-3 py-2 hover:bg-muted">E-Rechnung prüfen</Link>
        <Link to="/de/wissen" className="rounded-md border px-3 py-2 hover:bg-muted">Alle Beiträge</Link>
      </div>
    </article>
  );
}
