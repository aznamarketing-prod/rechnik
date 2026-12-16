import { CircleCheck, UserRound } from "lucide-react";

const CHECKED = [
  "Aufbau der Datei nach den technischen Spezifikationen (XRechnung 3.0.2, ZUGFeRD / Factur-X, Peppol BIS 3.0)",
  "Geschäftsregeln der Spezifikationen von KoSIT, FeRD und OpenPeppol – fest eingebunden und lokal ausgeführt",
  "Summen, Steuerbeträge und Rundungen",
  "Formale Gültigkeit der IBAN (Prüfziffer)",
];

const YOURS = [
  "Inhaltliche Richtigkeit: Leistung, Preise, Mengen und Steuersatz",
  "Ob der Empfänger dieses Format und diesen Übertragungsweg akzeptiert (E-Mail, Portal, Peppol)",
  "Aufbewahrung der Originaldatei – für Buchungsbelege grundsätzlich 8 Jahre (§ 147 AO)",
  "Steuerliche Beurteilung im Einzelfall – Rechnik ersetzt keine Steuerberatung",
];

export function ScopeDisclosure() {
  return (
    <section aria-labelledby="scope-heading">
      <p className="text-sm font-medium text-primary">Ehrlich gesagt</p>
      <h2 id="scope-heading" className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Was Rechnik prüft – und was bei Ihnen bleibt</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-success/30 bg-success/5 p-5">
          <h3 className="flex items-center gap-2 font-semibold text-foreground"><CircleCheck className="h-5 w-5 text-success" aria-hidden />Prüft Rechnik technisch</h3>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-foreground/85">
            {CHECKED.map((item) => <li key={item} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-success" aria-hidden />{item}</li>)}
          </ul>
        </div>
        <div className="rounded-xl border border-border bg-card p-5">
          <h3 className="flex items-center gap-2 font-semibold text-foreground"><UserRound className="h-5 w-5 text-muted-foreground" aria-hidden />Liegt in Ihrer Verantwortung</h3>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-foreground/85">
            {YOURS.map((item) => <li key={item} className="flex gap-2"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground" aria-hidden />{item}</li>)}
          </ul>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Die Prüfung läuft im Browser (XSD-Schema per WebAssembly, Schematron per SaxonJS), nicht mit dem Java-Referenzprüfprogramm der KoSIT; in Einzelfällen können Ergebnisse abweichen.</p>
    </section>
  );
}
