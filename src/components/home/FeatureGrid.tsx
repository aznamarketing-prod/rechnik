import { Archive, BadgePercent, FileCheck2, FileText, Lock, Palette, QrCode, Receipt, ShieldCheck, type LucideIcon } from "lucide-react";

const FEATURES: Array<{ icon: LucideIcon; title: string; text: string }> = [
  { icon: BadgePercent, title: "Für Kleinunternehmer", text: "Rechnungen ohne Umsatzsteuer mit dem korrekten Hinweis nach § 19 UStG – kein Rätseln über Steuerfelder." },
  { icon: FileText, title: "ZUGFeRD als PDF", text: "Eine lesbare PDF-Rechnung, in der die maschinenlesbaren Rechnungsdaten bereits enthalten sind – vor dem Download geprüft." },
  { icon: FileCheck2, title: "XRechnung & Peppol", text: "Für öffentliche Auftraggeber und Unternehmen, die eine reine Datendatei verlangen." },
  { icon: QrCode, title: "Bezahlcode (GiroCode)", text: "Ihre Kunden scannen den Code mit der Banking-App – Betrag, IBAN und Zahlungsreferenz werden direkt in der Überweisung vorbefüllt." },
  { icon: Receipt, title: "Rechnungskorrekturen", text: "Kaufmännische Korrekturen (Typ 381) mit Bezug auf die ursprüngliche Rechnung, ohne die Originaldatei zu verändern." },
  { icon: Palette, title: "Eigenes Logo & Farbe", text: "Ihr Logo und Ihre Akzentfarbe auf der PDF-Rechnung – auf Wunsch nur in Ihrem Browser gespeichert." },
  { icon: Archive, title: "Monatspaket für die Buchhaltung", text: "Freiwilliges Journal auf Ihrem Gerät: Originaldateien und Übersicht als ZIP für Ihre Steuerberatung." },
  { icon: ShieldCheck, title: "Kostenlos & werbefrei", text: "Alle Funktionen ohne Abo, Bezahlschranke oder Werbung. Freiwillige Unterstützung schaltet keine Extras frei – alle nutzen dasselbe Werkzeug." },
  { icon: Lock, title: "Datenschutz ohne Datei-Upload", text: "Ihre Rechnungsinhalte werden uns nicht zur Verarbeitung überlassen. Technische Zugriffsdaten beim Website-Besuch sind davon getrennt." },
];

export function FeatureGrid() {
  return (
    <section aria-labelledby="features-heading">
      <p className="text-sm font-medium text-primary">Was Rechnik kann</p>
      <h2 id="features-heading" className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Alles für die tägliche Rechnung – ohne Fachchinesisch</h2>
      <div className="mt-6 grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div key={title} className="bg-card p-5">
            <Icon className="h-5 w-5 text-primary" aria-hidden />
            <h3 className="mt-3 font-semibold text-foreground">{title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
