import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { breadcrumbNode, ldScript, techArticleNode } from "@/lib/seo/structured-data";

const TITLE = "Pflichtangaben einer E-Rechnung: Checkliste | Rechnik";
const DESCRIPTION = "Welche Angaben gehören in eine E-Rechnung? Checkliste nach § 14 Abs. 4 UStG mit dem passenden Feld (BT) in XRechnung und ZUGFeRD – plus Sonderfälle wie Kleinunternehmer und Reverse Charge.";
const URL = "https://rechnik.de/de/pflichtangaben";

export const Route = createFileRoute("/de/pflichtangaben")({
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
      techArticleNode({ headline: "Pflichtangaben einer E-Rechnung", path: "/de/pflichtangaben", description: DESCRIPTION, about: ["Pflichtangaben", "§ 14 UStG", "XRechnung", "ZUGFeRD", "EN 16931"] }),
      breadcrumbNode([["Ratgeber E-Rechnung", "/de/ratgeber"], ["Pflichtangaben", "/de/pflichtangaben"]]),
    ])],
  }),
  component: PflichtangabenPage,
});

const FIELDS: Array<[angabe: string, norm: string, bt: string]> = [
  ["Vollständiger Name und Anschrift von Ihnen (Verkäufer)", "§ 14 Abs. 4 Nr. 1", "BT-27, BT-35 bis BT-40"],
  ["Vollständiger Name und Anschrift Ihres Kunden", "§ 14 Abs. 4 Nr. 1", "BT-44, BT-50 bis BT-55"],
  ["Ihre Steuernummer oder USt-IdNr.", "§ 14 Abs. 4 Nr. 2", "BT-32 bzw. BT-31"],
  ["Ausstellungsdatum", "§ 14 Abs. 4 Nr. 3", "BT-2"],
  ["Einmalige, fortlaufende Rechnungsnummer", "§ 14 Abs. 4 Nr. 4", "BT-1"],
  ["Menge und Bezeichnung der Lieferung oder Art und Umfang der Leistung", "§ 14 Abs. 4 Nr. 5", "BT-129, BT-130, BT-153"],
  ["Zeitpunkt der Lieferung oder Leistung (Leistungsdatum oder -zeitraum)", "§ 14 Abs. 4 Nr. 6", "BT-72 bzw. BT-73/BT-74"],
  ["Nettobetrag, aufgeschlüsselt nach Steuersätzen und Steuerbefreiungen", "§ 14 Abs. 4 Nr. 7", "BT-116, BT-118"],
  ["Im Voraus vereinbarte Entgeltminderungen (z. B. Skonto)", "§ 14 Abs. 4 Nr. 7", "BT-20"],
  ["Steuersatz und Steuerbetrag – oder Hinweis auf die Steuerbefreiung", "§ 14 Abs. 4 Nr. 8", "BT-119, BT-117 bzw. BT-120"],
];

const SPECIAL = [
  { title: "Kleinunternehmer (§ 19 UStG)", text: "Keine Umsatzsteuer ausweisen; stattdessen ein Hinweis auf die Steuerbefreiung nach § 19 UStG (Steuerkategorie E mit Befreiungsgrund, BT-120). Eine E-Rechnung ist für Kleinunternehmer freiwillig (§ 34a UStDV)." },
  { title: "Reverse Charge", text: "Der Hinweis „Steuerschuldnerschaft des Leistungsempfängers“ ist Pflicht (§ 14a Abs. 5 UStG); Steuerkategorie AE." },
  { title: "Innergemeinschaftliche Lieferung", text: "USt-IdNr. von Ihnen und Ihrem Kunden (BT-31, BT-48) sowie ein Hinweis auf die Steuerbefreiung (§ 14a Abs. 3 UStG); Steuerkategorie K." },
  { title: "Kleinbetragsrechnung bis 250 € brutto", text: "Weniger Angaben genügen: Ihr Name und Ihre Anschrift, Ausstellungsdatum, Menge und Art der Leistung, Gesamtbetrag mit Steuer sowie der Steuersatz (§ 33 UStDV). Eine E-Rechnung ist hier nicht vorgeschrieben." },
  { title: "Gutschrift durch den Kunden", text: "Rechnet Ihr Kunde für Sie ab, muss die Angabe „Gutschrift“ enthalten sein (§ 14 Abs. 4 Nr. 10 UStG). Rechnik erstellt solche Gutschriften nicht; eine Rechnungskorrektur (Typ 381) ist etwas anderes." },
] as const;

function PflichtangabenPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Pflichtangaben einer E-Rechnung" subtitle="Was in jede Rechnung an ein Unternehmen gehört – und in welchem Feld es in XRechnung und ZUGFeRD steht." />
      <p className="text-sm leading-relaxed text-muted-foreground">Bei einer E-Rechnung müssen die Pflichtangaben im strukturierten Teil stehen, also in der XML-Datei. Das sichtbare PDF einer ZUGFeRD-Rechnung allein genügt nicht. Die Feldnummern (BT) stammen aus der europäischen Norm EN 16931, auf der XRechnung und ZUGFeRD beruhen.</p>

      <section className="mt-6" aria-labelledby="pa-list">
        <h2 id="pa-list" className="text-lg font-semibold text-foreground">Checkliste nach § 14 Abs. 4 UStG</h2>
        <ol className="mt-4 divide-y divide-border overflow-hidden rounded-xl border border-border bg-card">
          {FIELDS.map(([angabe, norm, bt], i) => (
            <li key={angabe} className="flex gap-3 p-4">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-foreground">{angabe}</p>
                <p className="mt-1 text-xs text-muted-foreground">{norm} UStG · Feld {bt}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-8" aria-labelledby="pa-special">
        <h2 id="pa-special" className="text-lg font-semibold text-foreground">Sonderfälle</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {SPECIAL.map((s) => (
            <article key={s.title} className="rounded-xl border border-border bg-card p-4">
              <h3 className="text-sm font-semibold text-foreground">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{s.text}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="mt-8 rounded-xl border border-border bg-muted/40 p-5" aria-labelledby="pa-xr">
        <h2 id="pa-xr" className="text-base font-semibold text-foreground">Zusätzlich bei XRechnung</h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
          <li>Käuferreferenz (BT-10) – bei Behörden die Leitweg-ID</li>
          <li>Kontaktangaben des Verkäufers: Name, Telefon, E-Mail (BT-41 bis BT-43)</li>
          <li>Elektronische Adressen von Verkäufer und Käufer (BT-34, BT-49)</li>
        </ul>
      </section>

      <section className="mt-8 rounded-xl border border-primary/30 bg-primary/5 p-5" aria-labelledby="pa-tool">
        <h2 id="pa-tool" className="text-base font-semibold text-foreground">So hilft Rechnik</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Der Rechnungsassistent fragt diese Angaben Schritt für Schritt ab und prüft die fertige Datei gegen die technischen Spezifikationen von KoSIT und FeRD – kostenlos und direkt in Ihrem Browser. Die Prüfung ist technisch: Ob Steuersatz oder Befreiung im Einzelfall stimmen, beurteilt sie nicht.</p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <Button asChild><Link to="/de/erstellen">E-Rechnung erstellen<ArrowRight className="h-4 w-4" aria-hidden /></Link></Button>
          <Button asChild variant="outline"><Link to="/de/pruefen">Vorhandene Rechnung prüfen</Link></Button>
        </div>
      </section>

      <section className="mt-8 text-sm" aria-labelledby="pa-sources">
        <h2 id="pa-sources" className="font-semibold text-foreground">Quellen</h2>
        <ul className="mt-3 space-y-2 text-muted-foreground">
          <li><a className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-foreground" href="https://www.gesetze-im-internet.de/ustg_1980/__14.html" target="_blank" rel="noreferrer">§ 14 UStG: Ausstellung von Rechnungen <ExternalLink className="h-3.5 w-3.5" aria-hidden /></a></li>
          <li><a className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-foreground" href="https://www.gesetze-im-internet.de/ustg_1980/__14a.html" target="_blank" rel="noreferrer">§ 14a UStG: Zusätzliche Pflichten in besonderen Fällen <ExternalLink className="h-3.5 w-3.5" aria-hidden /></a></li>
          <li><a className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-foreground" href="https://www.gesetze-im-internet.de/ustdv_1980/__33.html" target="_blank" rel="noreferrer">§ 33 UStDV: Kleinbetragsrechnungen <ExternalLink className="h-3.5 w-3.5" aria-hidden /></a></li>
        </ul>
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">Allgemeine Information mit Rechtsstand November 2026, keine Steuer- oder Rechtsberatung. Erleichterungen nach dem BMF-Schreiben vom 15.10.2026 (z. B. für Bauleistungen oder Endrechnungen) sind hier nicht einzeln aufgeführt. <Link to="/de/e-rechnungspflicht" className="underline underline-offset-4">Gilt die E-Rechnungspflicht für mich?</Link></p>
      </section>
    </div>
  );
}
