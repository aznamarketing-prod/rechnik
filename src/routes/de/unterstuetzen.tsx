import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Code2, ExternalLink, Heart, Lock } from "lucide-react";
import { OPERATOR } from "@/content/operator";
import { PageHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { FREE_FEATURES, KOFI_URL, LICENSE_NAME, REPO_URL } from "@/lib/open-source";
import { breadcrumbNode, ldScript, webApplicationNode } from "@/lib/seo/structured-data";

const TITLE = "Open Source & Unterstützen: Rechnik ist kostenlos | Rechnik";
const DESCRIPTION = "Rechnik ist kostenlos und quelloffen, ohne Konto und ohne Tarife. So funktioniert es im Browser, so können Sie mitmachen oder das Projekt freiwillig unterstützen.";

export const Route = createFileRoute("/de/unterstuetzen")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: "https://rechnik.de/de/unterstuetzen" }, { property: "og:type", content: "website" },
      { property: "og:image", content: "https://rechnik.de/og-image.png" }, { property: "og:image:width", content: "1200" }, { property: "og:image:height", content: "630" }, { name: "twitter:image", content: "https://rechnik.de/og-image.png" }, { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://rechnik.de/de/unterstuetzen" }],
    scripts: [ldScript([
      breadcrumbNode([["Open Source & Unterstützen", "/de/unterstuetzen"]]),
      webApplicationNode({
        name: "Rechnik",
        path: "/",
        description: "Kostenloses, quelloffenes Werkzeug zum Öffnen, Prüfen und Erstellen von E-Rechnungen im Browser.",
        features: [...FREE_FEATURES],
        ...(REPO_URL ? { license: `${REPO_URL}/blob/main/LICENSE` } : {}),
      }),
    ])],
  }),
  component: SupportPage,
});

const CONTRIBUTIONS = [
  ["Fehler melden", "Beschreiben Sie, was Sie erwartet haben und was passiert ist – ohne echte Rechnungsdaten."],
  ["Testrechnungen beisteuern", "Erfundene oder vollständig anonymisierte Beispiele helfen, Sonderfälle abzudecken."],
  ["Prüfregeln und Formate", "Hinweise auf fehlende Regeln, neue Versionen der Standards oder missverständliche Meldungen."],
  ["Barrierefreiheit und Sprache", "Rückmeldungen zu Bedienung mit Tastatur und Screenreader sowie zu verständlicheren Texten."],
] as const;

function SupportPage() {
  return (
    <div>
      <PageHeader title="Open Source & Unterstützen" subtitle="Rechnik ist kostenlos und quelloffen. Es gibt keine Tarife, kein Konto und keine Funktionen hinter einer Bezahlschranke." />

      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="frei-title" className="rounded-lg border border-border bg-card p-5">
          <h2 id="frei-title" className="font-semibold text-foreground">Alles ist kostenlos</h2>
          <ul className="mt-4 space-y-2 text-sm">
            {FREE_FEATURES.map((feature) => <li key={feature} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />{feature}</li>)}
          </ul>
          <Button asChild className="mt-5"><Link to="/de/erstellen">Rechnung erstellen</Link></Button>
        </section>

        <section aria-labelledby="lokal-title" className="rounded-lg border border-border bg-card p-5">
          <h2 id="lokal-title" className="flex items-center gap-2 font-semibold text-foreground"><Lock className="h-4 w-4 text-success" aria-hidden />Läuft in Ihrem Browser</h2>
          <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
            <li>Rechnungsdateien werden auf Ihrem Gerät gelesen, geprüft und erstellt. Sie werden nicht an uns gesendet.</li>
            <li>Die technische Prüfung nutzt die veröffentlichten Regeln für XRechnung, ZUGFeRD / Factur-X und Peppol, die lokal ausgeführt werden.</li>
            <li>Vorlagen und Journal sind freiwillig und bleiben auf Ihrem Gerät. Rechnik ist ein Prüf-, Anzeige- und Erstellungs-Werkzeug – kein GoBD-konformes Revisionsarchiv.</li>
          </ul>
        </section>
      </div>

      <section aria-labelledby="unterstuetzen-title" className="mt-4 rounded-lg border border-primary/40 bg-primary/5 p-5">
        <h2 id="unterstuetzen-title" className="flex items-center gap-2 font-semibold text-foreground"><Heart className="h-4 w-4 text-primary" aria-hidden />Freiwillig unterstützen</h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Der Betrieb verursacht laufende Kosten: Domain, Hosting und Geräte zum Testen. Wenn Rechnik Ihnen Arbeit abnimmt, können Sie {OPERATOR.company} mit einem freiwilligen Beitrag über Ko-fi unterstützen.
        </p>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          Ein Beitrag ist ein Geschenk ohne Gegenleistung: Sie erhalten dafür keine zusätzlichen Funktionen, keine Vorrangbehandlung und keine Nennung. Rechnik bleibt für alle gleich.
        </p>
        <Button asChild className="mt-4">
          <a href={KOFI_URL} target="_blank" rel="noopener noreferrer"><Heart aria-hidden /> Auf Ko-fi unterstützen <ExternalLink aria-hidden /></a>
        </Button>
        <p className="mt-2 text-xs text-muted-foreground">Der Link öffnet ko-fi.com in einem neuen Tab. Erst dann gelten die Bedingungen und Datenschutzhinweise von Ko-fi. Details in der <Link to="/de/datenschutz" className="underline underline-offset-2">Datenschutzerklärung</Link>.</p>
      </section>

      <section aria-labelledby="mitmachen-title" className="mt-8 border-t border-border pt-6">
        <h2 id="mitmachen-title" className="flex items-center gap-2 font-semibold text-foreground"><Code2 className="h-4 w-4" aria-hidden />Mitmachen</h2>
        <ul className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
          {CONTRIBUTIONS.map(([title, text]) => <li key={title}><strong className="block text-foreground">{title}</strong><span className="text-muted-foreground">{text}</span></li>)}
        </ul>
        <p className="mt-5 text-sm text-muted-foreground">
          Der Quelltext von Rechnik steht unter der {LICENSE_NAME}-Lizenz. Enthaltene Bausteine anderer Anbieter stehen unter eigenen Lizenzen; die Laufzeit für die Schematron-Prüfung (SaxonJS) ist kostenfrei nutzbar, aber nicht quelloffen.
          {REPO_URL
            ? <> <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Zum Quelltext</a></>
            : " Das öffentliche Quelltext-Verzeichnis wird hier verlinkt, sobald es veröffentlicht ist."}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Unternehmen und Behörden mit Fragen zu Einsatz oder Anpassung erreichen uns unter <a href={`mailto:${OPERATOR.email}`} className="underline underline-offset-2">{OPERATOR.email}</a>.
        </p>
      </section>
    </div>
  );
}
