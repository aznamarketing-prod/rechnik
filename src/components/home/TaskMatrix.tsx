import { Link } from "@tanstack/react-router";
import { Archive, ArrowRight, FilePlus2, FileSearch, LifeBuoy, type LucideIcon } from "lucide-react";

interface TaskItem {
  to: "/de/pruefen" | "/de/erstellen" | "/de/journal" | "/de/wissen";
  slug?: string;
  icon: LucideIcon;
  situation: string;
  title: string;
  solution: string;
  cta: string;
}

const TASKS: TaskItem[] = [
  { to: "/de/pruefen", icon: FileSearch, situation: "„Ich habe eine XML-Datei bekommen und kann sie nicht lesen.“", title: "Rechnung öffnen & prüfen", solution: "Positionen, Beträge und Bankdaten übersichtlich anzeigen – und prüfen, ob die Datei den technischen Spezifikationen (XRechnung & ZUGFeRD) entspricht.", cta: "Datei öffnen" },
  { to: "/de/erstellen", icon: FilePlus2, situation: "„Mein Kunde verlangt eine XRechnung oder ZUGFeRD.“", title: "E-Rechnung erstellen", solution: "Schritt für Schritt zur fertigen XRechnung oder ZUGFeRD-PDF – auch für Kleinunternehmer und Rechnungskorrekturen (Typ 381).", cta: "Rechnung schreiben" },
  { to: "/de/journal", icon: Archive, situation: "„Am Monatsende will meine Buchhaltung alles gesammelt.“", title: "Monatsbelege bündeln", solution: "Freiwillig auf diesem Gerät sammeln und als Monatspaket mit Originaldateien und Übersicht herunterladen.", cta: "Zum Journal" },
  { to: "/de/wissen", slug: "xrechnung-fehlermeldung-beheben", icon: LifeBuoy, situation: "„Meine Rechnung wurde mit einer Fehlermeldung abgelehnt.“", title: "Fehlermeldung verstehen", solution: "Was hinter Meldungen wie BR-DE-15 oder BR-CO-10 steckt – und wie Sie Ihre Rechnung korrigieren.", cta: "Im Wissen nachschlagen" },
];

export function TaskMatrix() {
  return (
    <section aria-labelledby="tasks-heading">
      <p className="text-sm font-medium text-primary">Wobei können wir helfen?</p>
      <h2 id="tasks-heading" className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Wählen Sie Ihre Situation</h2>
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {TASKS.map(({ to, slug, icon: Icon, situation, title, solution, cta }) => (
          <Link key={to} {...(slug ? { to: "/de/wissen/$slug" as const, params: { slug } } : { to })} className="group flex flex-col rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden /></span>
              <div>
                <h3 className="font-semibold text-foreground">{title}</h3>
                <p className="mt-1 text-sm italic text-muted-foreground">{situation}</p>
              </div>
            </div>
            <p className="mt-4 flex-1 text-sm leading-relaxed text-foreground/80">{solution}</p>
            <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary">{cta}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
          </Link>
        ))}
      </div>
    </section>
  );
}
