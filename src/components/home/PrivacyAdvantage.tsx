import { Check, Minus, ShieldCheck } from "lucide-react";

const ROWS: Array<{ topic: string; typical: string; rechnik: string }> = [
  { topic: "Wo wird die Datei verarbeitet?", typical: "Häufig auf dem Server des Anbieters – die Datei wird dafür hochgeladen.", rechnik: "Auf Ihrem eigenen Gerät, direkt im Browser. Die Rechnungsdatei wird dafür nicht hochgeladen." },
  { topic: "Wer kann Rechnungsinhalte sehen?", typical: "Der Anbieter verarbeitet Kunden-, Bank- und Betragsdaten auf seinen Systemen.", rechnik: "Wir erhalten Ihre Rechnungsinhalte bei der Bearbeitung nicht. Sie bleiben auf Ihrem Gerät." },
  { topic: "Auftragsverarbeitung (Art. 28 DSGVO)", typical: "Oft ist ein Auftragsverarbeitungsvertrag mit dem Anbieter nötig.", rechnik: "Für die lokale Rechnungsbearbeitung werden uns keine Rechnungsinhalte zur Verarbeitung überlassen. Website-Betrieb und freiwillige Kontaktaufnahme sind davon getrennt; dafür gelten unsere Datenschutzhinweise." },
  { topic: "Konto & Registrierung", typical: "Vielfach Anmeldung oder Registrierung vor der ersten Nutzung.", rechnik: "Öffnen, Prüfen und Erstellen ohne Konto und ohne Zahlungsdaten." },
];

export function PrivacyAdvantage() {
  return (
    <section aria-labelledby="privacy-heading" className="rounded-2xl border border-border bg-card p-5 sm:p-8">
      <div className="max-w-2xl">
        <p className="inline-flex items-center gap-2 text-sm font-medium text-success"><ShieldCheck className="h-4 w-4" aria-hidden />Datenschutz durch Bauweise</p>
        <h2 id="privacy-heading" className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Ihre Rechnungen bleiben auf Ihrem Gerät</h2>
        <p className="mt-3 leading-relaxed text-muted-foreground">Rechnungen enthalten Kundennamen, Beträge und Bankverbindungen. Deshalb arbeitet Rechnik anders als viele Online-Dienste: Lesen, Prüfen und Erstellen passiert vollständig in Ihrem Browser.</p>
      </div>

      <div className="mt-6 overflow-hidden rounded-xl border border-border">
        <div className="hidden grid-cols-[1fr_1.2fr_1.2fr] bg-muted/60 text-sm font-medium text-foreground md:grid">
          <div className="p-4" />
          <div className="p-4 text-muted-foreground">Viele Online-Dienste</div>
          <div className="p-4 text-primary">Rechnik</div>
        </div>
        {ROWS.map(({ topic, typical, rechnik }) => (
          <div key={topic} className="grid gap-3 border-t border-border p-4 first:border-t-0 md:grid-cols-[1fr_1.2fr_1.2fr] md:gap-0 md:p-0 md:first:border-t">
            <div className="text-sm font-semibold text-foreground md:p-4">{topic}</div>
            <div className="flex gap-2 text-sm text-muted-foreground md:p-4">
              <Minus className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /><span><span className="font-medium md:hidden">Viele Dienste: </span>{typical}</span>
            </div>
            <div className="flex gap-2 rounded-lg bg-success/10 p-3 text-sm text-foreground md:rounded-none md:p-4">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden /><span><span className="font-medium md:hidden">Rechnik: </span>{rechnik}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">Hinweis: Beim Aufruf der Website fallen beim Hosting technisch notwendige Verbindungsdaten an (z. B. IP-Adresse, aufgerufene Seite); die Besucherstatistik arbeitet ohne Cookies. Rechnungsinhalte gehören nicht dazu. Einzelheiten in der <a href="/de/datenschutz" className="underline underline-offset-4 hover:text-foreground">Datenschutzerklärung</a>. Keine Rechtsberatung.</p>
    </section>
  );
}
