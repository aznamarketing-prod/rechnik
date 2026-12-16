import { createFileRoute, Link } from "@tanstack/react-router";
import { breadcrumbNode, ldScript, techArticleNode } from "@/lib/seo/structured-data";
import { ArrowRight, ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/layout/AppShell";

const title = "E-Rechnungspflicht: Fristen, Formate & Aufbewahrung | Rechnik";
const description = "E-Rechnungspflicht verständlich: Übergangsfristen nach § 27 Abs. 38 UStG, Regeln für Kleinunternehmer (§ 34a UStDV), XRechnung vs. ZUGFeRD und 8 Jahre Aufbewahrung.";

export const Route = createFileRoute("/de/ratgeber")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: "https://rechnik.de/de/ratgeber" }, { property: "og:type", content: "article" },
      { property: "og:image", content: "https://rechnik.de/og-image.png" }, { property: "og:image:width", content: "1200" }, { property: "og:image:height", content: "630" }, { name: "twitter:image", content: "https://rechnik.de/og-image.png" }, { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://rechnik.de/de/ratgeber" }],
    scripts: [ldScript([
      techArticleNode({ headline: "E-Rechnung verständlich erklärt", path: "/de/ratgeber", description, about: ["E-Rechnungspflicht", "XRechnung", "ZUGFeRD", "Kleinunternehmerregelung", "Aufbewahrungsfristen"] }),
      breadcrumbNode([["Ratgeber E-Rechnung", "/de/ratgeber"]]),
    ])],
  }),
  component: GuidePage,
});

const topics = [
  {
    title: "E-Rechnungspflicht und Übergangsfristen",
    summary: "Seit 1. Januar 2025 müssen inländische Unternehmen E-Rechnungen grundsätzlich empfangen können. Für inländische B2B-Ausgangsrechnungen gilt bis 31. Dezember 2026 eine Übergangsregelung: Papierrechnungen bleiben ohne Zustimmung des Empfängers zulässig, sonstige elektronische Rechnungen wie einfache PDFs nur mit seiner Zustimmung. Betrug der Gesamtumsatz des Rechnungsausstellers im Vorjahr höchstens 800.000 €, verlängert sich die Übergangsregelung bis 31. Dezember 2027 (§ 27 Abs. 38 UStG). Ausnahmen bestehen u. a. für Kleinbetragsrechnungen (§ 33 UStDV, mit gesetzlichen Ausschlüssen) und Fahrausweise (§ 34 UStDV). Für nach § 19 Abs. 1 UStG steuerfreie Umsätze von Kleinunternehmern kann die Rechnung nach § 34a UStDV weiterhin als sonstige Rechnung übermittelt werden; eine allgemeine Befreiung von der Rechnungsausstellung folgt daraus nicht.",
  },
  {
    title: "XRechnung, ZUGFeRD und Profilgrenzen",
    summary: "Das Format einer E-Rechnung muss § 14 Abs. 1 Satz 6 UStG entsprechen: insbesondere EN-16931-konforme Formate, unter den gesetzlichen Voraussetzungen auch vereinbarte interoperable strukturierte Formate. XRechnung ist der zentrale deutsche Standard für Rechnungen an öffentliche Auftraggeber; welches Format und welche Zusatzangaben gelten, hängt vom jeweiligen Bundes- oder Landesrecht und vom Empfänger ab. ZUGFeRD / Factur-X verbindet eine PDF/A-3-Darstellung mit eingebetteten strukturierten Rechnungsdaten. Nach Verwaltungsauffassung des BMF sind ab Version 2.0.1 die Profile BASIC, EN 16931 und EXTENDED grundsätzlich geeignet; MINIMUM und BASIC WL erfüllen die Anforderungen an eine E-Rechnung nicht. Ein geeignetes Profil bestätigt nicht, dass die einzelne Rechnung inhaltlich richtig ist.",
  },
  {
    title: "Aufbewahrungsfristen",
    summary: "Nach § 147 Abs. 3 AO gilt seit dem BEG IV für Buchungsbelege grundsätzlich eine Aufbewahrungsfrist von 8 Jahren. Bücher, Inventare und Jahresabschlüsse unterliegen weiterhin der 10-jährigen Frist; Handels- und Geschäftsbriefe grundsätzlich der 6-jährigen Frist. Der Fristbeginn richtet sich nach § 147 Abs. 4 AO beziehungsweise § 14b Abs. 1 UStG; für die umsatzsteuerliche Rechnungsaufbewahrung beginnt die Frist mit dem Schluss des Kalenderjahres der Rechnungsausstellung. Solange Unterlagen für noch nicht verjährte Steuern von Bedeutung sind, kann sich die Frist verlängern. Bewahren Sie den strukturierten Rechnungsteil unverändert im Original auf; bei Hybridrechnungen sind nach BMF-Verwaltungsauffassung die strukturierten Daten maßgeblich. Rechnik ist kein GoBD-Revisionsarchiv.",
  },
  {
    title: "Pflichtangaben, Steuerhinweise und Prüffehler",
    summary: "Die Pflichtangaben nach §§ 14, 14a UStG gehören grundsätzlich in den strukturierten Teil; das BMF-Schreiben vom 15.10.2026 enthält Erleichterungen, etwa für Bauleistungen, Bruttopreis- und Endrechnungen. Bei einer Steuerbefreiung ist ein Hinweis auf die Befreiung erforderlich (§ 14 Abs. 4 UStG), bei Reverse Charge die Angabe „Steuerschuldnerschaft des Leistungsempfängers“ (§ 14a Abs. 5 UStG). Ob ein Prüffehler umsatzsteuerliche Folgen hat, hängt von der Fehlerart und der betroffenen Angabe ab: Formatfehler, Geschäftsregelfehler und materielle Steuerfehler sind zu unterscheiden. Eine technische Prüfung beurteilt nicht, ob eine Befreiung, ein Steuersatz oder der Vorsteuerabzug im Einzelfall zutrifft.",
  },
];

function GuidePage() {
  return (
    <>
      <PageHeader title="E-Rechnung verständlich erklärt" subtitle="Formate, Fristen und Aufbewahrung für kleine Unternehmen und Selbstständige." />
      <Link to="/de/erste-schritte" className="mb-3 block rounded-lg border border-primary/40 bg-primary/5 p-4 transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="font-semibold text-foreground">Neu bei der E-Rechnung? Erste Schritte</span>
        <span className="mt-1 block text-sm text-muted-foreground">Was Sie jetzt tun müssen – in 4 einfachen Schritten.</span>
        <span className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary">Zum Leitfaden<ArrowRight className="h-4 w-4" aria-hidden /></span>
      </Link>
      <div className="mb-6 grid gap-3 sm:grid-cols-2">
        <Link to="/de/e-rechnungspflicht" className="group rounded-lg border border-primary/40 bg-primary/5 p-4 transition-colors hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="font-semibold text-foreground">E-Rechnungspflicht-Check</span>
          <span className="mt-1 block text-sm text-muted-foreground">In 2 Minuten klären, ob und ab wann die Pflicht für Sie gilt.</span>
          <span className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary">Check starten<ArrowRight className="h-4 w-4" aria-hidden /></span>
        </Link>
        <Link to="/de/pflichtangaben" className="group rounded-lg border border-border bg-card p-4 transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="font-semibold text-foreground">Checkliste Pflichtangaben</span>
          <span className="mt-1 block text-sm text-muted-foreground">Was in jede E-Rechnung gehört – mit Feldnummern für XRechnung und ZUGFeRD.</span>
          <span className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-primary">Zur Checkliste<ArrowRight className="h-4 w-4" aria-hidden /></span>
        </Link>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {topics.map((topic) => (
          <article key={topic.title} className="rounded-lg border border-border bg-card p-5 md:p-6">
            <h2 className="font-semibold text-foreground">{topic.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{topic.summary}</p>
          </article>
        ))}
      </div>
      <section className="mt-6 rounded-lg border border-border bg-card p-5 text-sm" aria-labelledby="guide-technical-scope">
        <h2 id="guide-technical-scope" className="font-semibold text-foreground">Technische Prüfpakete und Grenzen</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-muted-foreground">
          <li>XRechnung-Spezifikation 3.0.2 mit KoSIT-Prüfkonfiguration v2026-08-31, EN-16931-Regeln 1.3.16 und XRechnung-Schematron 2.6.0.</li>
          <li>ZUGFeRD / Factur-X mit gepinnten FeRD-/FNFE-MPE-Profilregeln für ZUGFeRD 2.5 / Factur-X 1.09 beziehungsweise ZUGFeRD 2.5.2 / Factur-X 1.09.2 (FeRD-Commit 97ba0f3): MINIMUM, BASIC WL, BASIC, EN 16931 und EXTENDED.</li>
          <li>Peppol BIS Billing 3.0 (OpenPeppol-Release 3.0.22): UBL-2.1-Schema, EN-16931-Regeln sowie Peppol- und Länderregeln für Rechnung und Gutschrift. Nur Dateiprüfung und -erstellung – kein Versand über das Peppol-Netz und keine Prüfung, ob der Empfänger dort registriert ist.</li>
          <li>Die Prüfung verwendet lokale Web Worker: XML-Schema-Prüfung (XSD) per WebAssembly (xmllint) und Schematron-Regeln per SaxonJS. Manifeste und geladene Regel-/Schema-Dateien werden per SHA-256 gegen die gepinnten Werte geprüft. Es läuft nicht der Java-KoSIT-Referenzvalidator; Ergebnisse können daher abweichen.</li>
          <li>Automatisierte Regel- und Browsertests decken die angezeigten Szenarien ab. Sie sind keine Zusage für beliebige Dateien, Endgeräte oder eine vollständige Übereinstimmung mit jedem externen Validator.</li>
        </ul>
      </section>
      <section className="mt-6 rounded-lg border border-border bg-card p-5 text-sm" aria-labelledby="guide-sources">
        <h2 id="guide-sources" className="font-semibold text-foreground">Primärquellen & Spezifikationen</h2>
        <ul className="mt-3 space-y-2 text-muted-foreground">
          <li><a className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-foreground" href="https://www.bundesfinanzministerium.de/Content/DE/FAQ/e-rechnung.html" target="_blank" rel="noreferrer">BMF: Fragen und Antworten zur E-Rechnung <ExternalLink className="h-3.5 w-3.5" /></a></li>
          <li><a className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-foreground" href="https://www.gesetze-im-internet.de/ustg_1980/__27.html" target="_blank" rel="noreferrer">§ 27 UStG: Übergangsvorschriften <ExternalLink className="h-3.5 w-3.5" /></a></li>
          <li><a className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-foreground" href="https://www.gesetze-im-internet.de/ustdv_1980/__34a.html" target="_blank" rel="noreferrer">§ 34a UStDV: Rechnungen von Kleinunternehmern <ExternalLink className="h-3.5 w-3.5" /></a></li>
          <li><a className="inline-flex items-center gap-1.5 underline underline-offset-4 hover:text-foreground" href="https://www.gesetze-im-internet.de/ao_1977/__147.html" target="_blank" rel="noreferrer">§ 147 AO: Aufbewahrung von Unterlagen <ExternalLink className="h-3.5 w-3.5" /></a></li>
        </ul>
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">Allgemeine Informationen mit Rechtsstand November 2026 (u. a. BMF-Schreiben vom 15.10.2024, 15.10.2025 und 15.10.2026), keine Rechts- oder Steuerberatung. Für Ihren Einzelfall wenden Sie sich an eine Steuerberaterin, einen Steuerberater oder eine Rechtsanwältin beziehungsweise einen Rechtsanwalt.</p>
      </section>
    </>
  );
}
