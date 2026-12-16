import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ExternalLink, FileSearch, FolderArchive, Inbox, ListChecks } from "lucide-react";
import { PageHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { breadcrumbNode, ldScript, techArticleNode } from "@/lib/seo/structured-data";

const TITLE = "E-Rechnung: Was muss ich jetzt tun? Leitfaden für Selbstständige | Rechnik";
const DESCRIPTION = "E-Rechnung erhalten und unsicher? In 4 Schritten: Empfang einrichten, Datei kostenlos öffnen, richtig aufbewahren und eigene Pflichten klären – für Selbstständige, Handwerker und kleine Betriebe.";
const URL = "https://rechnik.de/de/erste-schritte";

const FAQ: Array<[q: string, a: string]> = [
  ["Brauche ich eine kostenpflichtige Buchhaltungssoftware?", "Für den reinen Empfang und das Öffnen genügen ein normales E-Mail-Postfach und ein kostenloses Anzeigeprogramm wie Rechnik. Eine Komplettsoftware ist für die Empfangsbereitschaft nicht vorgeschrieben; für Buchhaltung, Bankabgleich oder DATEV-Export kann sie trotzdem sinnvoll sein."],
  ["Ein Lieferant hat mir eine XML-Datei geschickt. Was nun?", "Speichern Sie die Datei unverändert ab und öffnen Sie sie in Rechnik unter „Rechnung prüfen“. Sie sehen Absender, Positionen, Beträge und Zahlungsdaten als lesbare Rechnung. Die Datei wird dabei nur in Ihrem Browser verarbeitet und nicht an unsere Server übertragen."],
  ["Darf ich E-Rechnungen ausdrucken und abheften?", "Ausdrucken ist erlaubt. Steuerlich maßgeblich bleibt aber die elektronische Originaldatei mit dem strukturierten XML-Teil. Sie muss unverändert digital aufbewahrt werden; ein reiner Papierausdruck reicht nicht aus."],
  ["Gilt die Pflicht auch für Kleinunternehmer nach § 19 UStG?", "Ja, beim Empfang: Auch Kleinunternehmer müssen E-Rechnungen entgegennehmen können. Beim Ausstellen dürfen sie grundsätzlich weiterhin eine sonstige Rechnung (Papier oder einfaches PDF) verwenden (§ 34a UStDV)."],
  ["Was ist bei Rechnungen an Behörden anders?", "Bei öffentlichen Auftraggebern können zusätzlich eigene Vorgaben der E-Rechnungs-Verordnungen von Bund und Ländern gelten, etwa eine Leitweg-ID und bestimmte Einreichungsportale. Fragen Sie im Zweifel beim Auftraggeber nach."],
];

export const Route = createFileRoute("/de/erste-schritte")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: URL },
      { property: "og:type", content: "article" },
      { property: "og:image", content: "https://rechnik.de/og-image.png" }, { property: "og:image:width", content: "1200" }, { property: "og:image:height", content: "630" }, { name: "twitter:image", content: "https://rechnik.de/og-image.png" }, { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [ldScript([
      techArticleNode({ headline: "E-Rechnung: Was muss ich jetzt tun?", path: "/de/erste-schritte", description: DESCRIPTION, about: ["E-Rechnung", "Empfangspflicht", "Aufbewahrung", "§ 14 UStG", "XRechnung", "ZUGFeRD"] }),
      breadcrumbNode([["Ratgeber E-Rechnung", "/de/ratgeber"], ["Erste Schritte", "/de/erste-schritte"]]),
      { "@type": "FAQPage", mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
    ])],
  }),
  component: ErsteSchrittePage,
});

const QUICK = [
  { label: "Empfangen", text: "Für inländische Unternehmer grundsätzlich seit 1. Januar 2025. Ein normales E-Mail-Postfach reicht aus." },
  { label: "Öffnen", text: "Kostenlos und ohne Anmeldung mit Rechnik. Rechnungsdateien und ihre Inhalte werden nicht an unsere Server übertragen." },
  { label: "Ausstellen", text: "Für viele Betriebe gelten Übergangsfristen bis Ende 2026 bzw. 2027. Rechnungen an Privatkunden oder Kleinbeträge bis 250 € dürfen weiterhin als sonstige Rechnung gehen." },
] as const;

const STEPS = [
  { icon: Inbox, title: "E-Mail-Postfach für den Empfang bereitstellen", text: "Nennen Sie Ihren Lieferanten eine Adresse für Rechnungen, z. B. rechnung@ihr-betrieb.de. Spezialsoftware ist dafür nicht nötig." },
  { icon: FileSearch, title: "E-Rechnung öffnen und prüfen", text: "Ziehen Sie die XML- oder ZUGFeRD-Datei in Rechnik. Sie sehen Beträge und Zahlungsdaten lesbar und können per GiroCode in der Banking-App bezahlen.", cta: { to: "/de/pruefen" as const, label: "Rechnung öffnen" } },
  { icon: FolderArchive, title: "Richtig ablegen und aufbewahren", text: "Speichern Sie die Originaldatei unverändert digital. Für Rechnungen gilt nach dem BEG IV regelmäßig eine Aufbewahrungsfrist von acht Jahren (§ 14b Abs. 1 UStG, § 147 Abs. 3 AO)." },
  { icon: ListChecks, title: "Eigene Pflichten klären", text: "Prüfen Sie mit dem Pflicht-Check, ob und ab wann Sie selbst E-Rechnungen schreiben müssen.", cta: { to: "/de/e-rechnungspflicht" as const, label: "Pflicht-Check starten" } },
];

function ErsteSchrittePage() {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="E-Rechnung: Was muss ich jetzt tun?" subtitle="Sie haben eine E-Rechnung erhalten oder möchten wissen, ob Sie selbst eine ausstellen müssen? Der kompakte Leitfaden für Selbstständige, Handwerker und kleine Betriebe." />

      <section aria-labelledby="es-quick" className="rounded-xl border border-primary/30 bg-primary/5 p-4 sm:p-5">
        <h2 id="es-quick" className="text-base font-semibold text-foreground">Das Wichtigste in Kürze</h2>
        <dl className="mt-3 grid gap-3 sm:grid-cols-3">
          {QUICK.map((q) => (
            <div key={q.label} className="min-w-0">
              <dt className="text-sm font-semibold text-primary">{q.label}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted-foreground">{q.text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="mt-8" aria-labelledby="es-diff">
        <h2 id="es-diff" className="scroll-mt-28 text-lg font-semibold text-foreground">PDF oder E-Rechnung – was ist der Unterschied?</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <article className="rounded-xl border border-border bg-card p-4">
            <h3 className="text-sm font-semibold text-foreground">Einfaches PDF (sonstige Rechnung)</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">Ein Bild der Rechnung für Menschen, ohne maschinenlesbare Daten. Es gilt seit 2025 nicht als E-Rechnung im Sinne von § 14 Abs. 1 UStG.</p>
          </article>
          <article className="rounded-xl border border-primary/40 bg-card p-4">
            <h3 className="text-sm font-semibold text-foreground">E-Rechnung (XRechnung oder ZUGFeRD)</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">Ein strukturierter Datensatz nach EN 16931 – als reine XML-Datei oder als PDF mit eingebetteter XML. Programme können ihn automatisch lesen.</p>
          </article>
        </div>
      </section>

      <section className="mt-8" aria-labelledby="es-steps">
        <h2 id="es-steps" className="scroll-mt-28 text-lg font-semibold text-foreground">In 4 Schritten startklar</h2>
        <ol className="mt-4 space-y-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3 rounded-xl border border-border bg-card p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><s.icon className="h-4 w-4" aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm font-semibold text-foreground">Schritt {i + 1}: {s.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
                {s.cta && (
                  <Button asChild size="sm" variant="outline" className="mt-3 whitespace-normal">
                    <Link to={s.cta.to}>{s.cta.label}<ArrowRight className="ml-1 h-4 w-4" aria-hidden /></Link>
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-8" aria-labelledby="es-faq">
        <h2 id="es-faq" className="scroll-mt-28 text-lg font-semibold text-foreground">Häufige Fragen</h2>
        <div className="mt-4 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group p-4">
              <summary className="cursor-pointer text-sm font-medium text-foreground">{q}</summary>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{a}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mt-8 rounded-xl border border-border bg-muted/40 p-4 text-sm text-muted-foreground" aria-labelledby="es-src">
        <h2 id="es-src" className="font-semibold text-foreground">Quellen</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          <li>§§ 14, 14a, 14b, 27 Abs. 38 UStG; §§ 33, 34a UStDV; § 147 Abs. 3 AO</li>
          <li><a href="https://www.bundesfinanzministerium.de/Content/DE/FAQ/e-rechnung.html" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-foreground">BMF: Fragen und Antworten zur E-Rechnung<ExternalLink className="h-3 w-3" aria-hidden /></a></li>
        </ul>
        <p className="mt-3">Unverbindliche Orientierungshilfe. Ersetzt keine Steuer- oder Rechtsberatung.</p>
      </section>
    </div>
  );
}
