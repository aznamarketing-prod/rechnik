import { createFileRoute, Link } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/layout/AppShell";
import { PflichtCheckWizard } from "@/components/pflicht-check/PflichtCheckWizard";
import { breadcrumbNode, ldScript, webApplicationNode } from "@/lib/seo/structured-data";
import type { Ziel } from "@/lib/pflicht-check/engine";

const TITLE = "E-Rechnungspflicht-Check 2026: Gilt sie für mich? | Rechnik";
const DESCRIPTION = "Kostenloser Check in 2 Minuten: Müssen Sie E-Rechnungen empfangen oder ausstellen? Mit Übergangsfristen bis 2026/2027 und Ausnahmen für Kleinunternehmer, Kleinbeträge und Privatkunden.";
const URL = "https://rechnik.de/de/e-rechnungspflicht";

export const Route = createFileRoute("/de/e-rechnungspflicht")({
  staticData: { sitemap: true },
  validateSearch: (search: Record<string, unknown>): { ziel?: Ziel } =>
    search["ziel"] === "empfangen" || search["ziel"] === "ausstellen" ? { ziel: search["ziel"] } : {},
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: URL },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://rechnik.de/og-image.png" }, { property: "og:image:width", content: "1200" }, { property: "og:image:height", content: "630" }, { name: "twitter:image", content: "https://rechnik.de/og-image.png" }, { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: URL }],
    scripts: [ldScript([
      webApplicationNode({
        name: "Rechnik E-Rechnungspflicht-Check",
        path: "/de/e-rechnungspflicht",
        description: DESCRIPTION,
        features: ["Empfangspflicht seit 1.1.2025 prüfen", "Ausstellungspflicht je Kundentyp prüfen", "Ausnahmen für Kleinunternehmer (§ 34a UStDV), Kleinbeträge bis 250 € (§ 33 UStDV) und steuerfreie Leistungen", "Übergangsfristen nach § 27 Abs. 38 UStG mit Restlaufzeit"],
      }),
      breadcrumbNode([["Ratgeber E-Rechnung", "/de/ratgeber"], ["E-Rechnungspflicht-Check", "/de/e-rechnungspflicht"]]),
    ])],
  }),
  component: PflichtCheckPage,
});

const TIMELINE = [
  { date: "Seit 1.1.2025", text: "Alle Unternehmen in Deutschland müssen E-Rechnungen empfangen können – auch Kleinunternehmer. Ein E-Mail-Postfach reicht." },
  { date: "Ab 1.1.2027", text: "Wer 2026 mehr als 800.000 € Gesamtumsatz hatte, muss an Unternehmen in Deutschland E-Rechnungen schreiben." },
  { date: "Ab 1.1.2028", text: "Die Pflicht gilt für alle übrigen Unternehmen. Bis dahin bleiben Papierrechnungen erlaubt, ein einfaches PDF nur mit Zustimmung des Kunden." },
] as const;

const EXCEPTIONS = [
  "Rechnungen an Privatkunden",
  "Kleinunternehmer nach § 19 UStG (§ 34a UStDV)",
  "Kleinbetragsrechnungen bis 250 € brutto (§ 33 UStDV)",
  "Fahrausweise (§ 34 UStDV)",
  "Steuerfreie Leistungen nach § 4 Nr. 8 bis 29 UStG",
  "Kunden im Ausland",
  "Juristische Personen, die nicht als Unternehmer handeln (z. B. manche Behörden oder Vereine)",
] as const;

function PflichtCheckPage() {
  const { ziel } = Route.useSearch();
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="E-Rechnungspflicht-Check: Was gilt für mich?" subtitle="Ein paar kurze Fragen – danach wissen Sie, ob Sie E-Rechnungen empfangen und selbst schreiben müssen und welche Frist für Sie gilt." />
      <PflichtCheckWizard {...(ziel ? { initialZiel: ziel } : {})} />

      <section className="mt-10 grid gap-6 md:grid-cols-[1.4fr_1fr]" aria-labelledby="pflicht-overview">
        <div>
          <h2 id="pflicht-overview" className="text-lg font-semibold text-foreground">Die E-Rechnungspflicht in Kürze</h2>
          <ol className="mt-4 space-y-4 border-l-2 border-primary/30 pl-5">
            {TIMELINE.map((t) => (
              <li key={t.date} className="relative">
                <span className="absolute -left-[1.6rem] top-1 h-2.5 w-2.5 rounded-full bg-primary" aria-hidden />
                <p className="text-sm font-semibold text-foreground">{t.date}</p>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t.text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-muted-foreground">Maßgeblich ist der Zeitpunkt der Leistung, nicht das Rechnungsdatum. Rechnungen im EDI-Verfahren bleiben mit Zustimmung des Kunden bis 31.12.2027 zulässig.</p>
        </div>
        <div className="rounded-xl border border-border bg-muted/40 p-5">
          <h2 className="text-base font-semibold text-foreground">Keine Pflicht zum Ausstellen</h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            {EXCEPTIONS.map((e) => <li key={e}>{e}</li>)}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">Empfangen müssen Unternehmen E-Rechnungen trotzdem können.</p>
        </div>
      </section>

      <section className="mt-8 rounded-xl border border-border bg-card p-5 text-sm" aria-labelledby="pflicht-sources">
        <h2 id="pflicht-sources" className="font-semibold text-foreground">Mehr dazu</h2>
        <ul className="mt-3 space-y-2 text-muted-foreground">
          <li><Link to="/de/pflichtangaben" className="underline underline-offset-4 hover:text-foreground">Checkliste: Pflichtangaben einer E-Rechnung</Link></li>
          <li><Link to="/de/ratgeber" className="underline underline-offset-4 hover:text-foreground">Ratgeber: Formate, Fristen und Aufbewahrung</Link></li>
          <li><a className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-foreground" href="https://www.bundesfinanzministerium.de/Content/DE/FAQ/e-rechnung.html" target="_blank" rel="noreferrer">BMF: Fragen und Antworten zur E-Rechnung <ExternalLink className="h-3.5 w-3.5" aria-hidden /></a></li>
          <li><a className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-foreground" href="https://www.gesetze-im-internet.de/ustg_1980/__27.html" target="_blank" rel="noreferrer">§ 27 UStG: Übergangsvorschriften <ExternalLink className="h-3.5 w-3.5" aria-hidden /></a></li>
        </ul>
      </section>
    </div>
  );
}
