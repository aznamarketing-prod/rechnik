import { Link } from "@tanstack/react-router";
import { ArrowRight, Inbox, Send, UserRound, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface Situation {
  icon: LucideIcon;
  who: string;
  badge: string;
  badgeClass: string;
  text: string;
  cta: string;
  to: "/de/pruefen" | "/de/e-rechnungspflicht";
  search?: { ziel: "ausstellen" | "empfangen" };
  primary?: boolean;
}

const SITUATIONS: Situation[] = [
  { icon: Inbox, who: "Ich bekomme Rechnungen von Firmen", badge: "Pflicht seit 1.1.2025", badgeClass: "bg-primary text-primary-foreground", text: "Jedes Unternehmen muss E-Rechnungen empfangen können – auch Kleinunternehmer. Ein E-Mail-Postfach reicht, zum Lesen genügt Rechnik.", cta: "E-Rechnung öffnen", to: "/de/pruefen" },
  { icon: Send, who: "Ich schreibe Rechnungen an Firmen", badge: "Übergang bis Ende 2026 / 2027", badgeClass: "bg-warning text-warning-foreground", text: "Ob und ab wann Sie selbst E-Rechnungen schreiben müssen, hängt von Umsatz, Rechnungsbetrag und Steuerstatus ab.", cta: "Pflicht-Check starten", to: "/de/e-rechnungspflicht", search: { ziel: "ausstellen" }, primary: true },
  { icon: UserRound, who: "Ich schreibe nur an Privatkunden", badge: "Keine Ausstellungspflicht", badgeClass: "bg-success text-success-foreground", text: "Papier oder PDF bleiben erlaubt. Empfangen müssen Sie E-Rechnungen als Unternehmer trotzdem können.", cta: "Empfang prüfen", to: "/de/e-rechnungspflicht", search: { ziel: "empfangen" } },
];

export function DecisionCompass() {
  return (
    <section aria-labelledby="compass-heading">
      <p className="text-sm font-medium text-primary">E-Rechnungspflicht</p>
      <h2 id="compass-heading" className="mt-1 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">Was gilt für mich?</h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">Empfangen und Ausstellen sind zwei verschiedene Pflichten. Wählen Sie, was auf Sie zutrifft.</p>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {SITUATIONS.map(({ icon: Icon, who, badge, badgeClass, text, cta, to, search, primary }) => (
          <Link key={who} to={to} {...(search ? { search } : {})}
            className={cn("group flex flex-col rounded-xl border bg-card p-5 transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", primary ? "border-primary/40 shadow-sm" : "border-border")}>
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="h-5 w-5" aria-hidden /></span>
            <h3 className="mt-4 font-semibold text-foreground">{who}</h3>
            <span className={cn("mt-2 inline-flex w-fit rounded-full px-2.5 py-0.5 text-xs font-medium", badgeClass)}>{badge}</span>
            <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
            <span className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary">{cta}<ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden /></span>
          </Link>
        ))}
      </div>
      <p className="mt-4 text-xs text-muted-foreground">Unverbindliche Orientierung, keine Steuerberatung. <Link to="/de/e-rechnungspflicht" className="underline underline-offset-4 hover:text-foreground">Zum vollständigen Pflicht-Check</Link></p>
    </section>
  );
}
