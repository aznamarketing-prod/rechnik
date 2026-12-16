import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export const HOME_FAQ: Array<{ q: string; a: string }> = [
  { q: "Muss ich meine Rechnungen hochladen?", a: "Nein. Rechnik liest, prüft und erstellt Rechnungen ausschließlich in Ihrem Browser. Die Rechnungsdatei wird dabei nicht an unsere Server übertragen." },
  { q: "Kostet Rechnik etwas? Brauche ich ein Konto?", a: "Öffnen, Prüfen und Erstellen einzelner E-Rechnungen ist kostenlos und ohne Konto möglich. Zusätzliche Funktionen für Vielnutzer sind in Vorbereitung." },
  { q: "Gilt die E-Rechnungspflicht auch für Kleinunternehmer?", a: "Seit dem 1. Januar 2025 müssen inländische Unternehmen – auch Kleinunternehmer – E-Rechnungen empfangen können. Für eigene Rechnungen über steuerfreie Umsätze nach § 19 UStG dürfen Kleinunternehmer nach § 34a UStDV weiterhin auch andere Rechnungsformate verwenden." },
  { q: "Was ist der Unterschied zwischen XRechnung und ZUGFeRD?", a: "Eine XRechnung ist eine reine Datendatei (XML), die vor allem öffentliche Auftraggeber verlangen. ZUGFeRD ist eine PDF-Rechnung, die dieselben Daten zusätzlich maschinenlesbar enthält – lesbar für Menschen und Buchhaltungssoftware." },
  { q: "Brauche ich mit Rechnik einen Auftragsverarbeitungsvertrag?", a: "Für die reine Bearbeitung im Browser nicht, da Rechnik keine Rechnungsinhalte auf eigenen Servern verarbeitet oder speichert. Ob im Einzelfall bei Nutzung von Website, Support oder optionalen Zusatzdiensten ein AV-Vertrag sinnvoll ist, richtet sich nach Art. 28 DSGVO. Keine Rechtsberatung." },
  { q: "Wie lange muss ich E-Rechnungen aufbewahren?", a: "Für Buchungsbelege – dazu zählen Rechnungen – gilt seit dem Bürokratieentlastungsgesetz IV grundsätzlich eine Frist von 8 Jahren (§ 147 AO). Bewahren Sie die Originaldatei unverändert auf." },
];

export function homeFaqJsonLd(): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: HOME_FAQ.map(({ q, a }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
  });
}

export function HomeFaq() {
  return (
    <section id="faq" aria-labelledby="faq-heading" className="mx-auto max-w-3xl scroll-mt-24">
      <h2 id="faq-heading" className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Häufige Fragen</h2>
      <Accordion type="single" collapsible className="mt-4">
        {HOME_FAQ.map(({ q, a }, index) => (
          <AccordionItem key={q} value={`faq-${index}`}>
            <AccordionTrigger className="text-left text-base">{q}</AccordionTrigger>
            <AccordionContent className="leading-relaxed text-muted-foreground">{a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
