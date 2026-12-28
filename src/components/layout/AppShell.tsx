import { Link } from "@tanstack/react-router";
import { FileSearch, FilePlus2, ShieldCheck, Heart, Archive, Lock } from "lucide-react";
import { lazy, Suspense, type ReactNode } from "react";
import { OPERATOR } from "@/content/operator";
import { RechnikLogo } from "@/components/brand/RechnikLogo";
import aznaLogo from "@/assets/azna-marketing.png.asset.json";
import { useFeedbackStore } from "@/store/feedback-store";
import { KOFI_URL, REPO_URL } from "@/lib/open-source";

const FeedbackDialog = lazy(() =>
  import("@/components/feedback/FeedbackDialog").then((module) => ({ default: module.FeedbackDialog })),
);

const nav = [
  { to: "/de/pruefen", label: "Rechnung prüfen", shortLabel: "Prüfen", icon: FileSearch },
  { to: "/de/erstellen", label: "Rechnung erstellen", shortLabel: "Erstellen", icon: FilePlus2 },
  { to: "/de/journal", label: "Journal", shortLabel: "Journal", icon: Archive },
  { to: "/de/ratgeber", label: "Ratgeber", shortLabel: "Ratgeber", icon: ShieldCheck },
  { to: "/de/unterstuetzen", label: "Unterstützen", shortLabel: "Unterstützen", icon: Heart },
] as const;

const FOOTER_COLUMNS = [
  { title: "Werkzeuge", links: [
    { to: "/de/pruefen", label: "Rechnung prüfen" },
    { to: "/de/erstellen", label: "Rechnung erstellen" },
    { to: "/de/journal", label: "Journal & Monatspaket" },
    { to: "/de/unterstuetzen", label: "Projekt unterstützen" },
  ] },
  { title: "Wissen", links: [
    { to: "/de/erste-schritte", label: "Erste Schritte" },
    { to: "/de/e-rechnungspflicht", label: "E-Rechnungspflicht-Check" },
    { to: "/de/pflichtangaben", label: "Pflichtangaben-Checkliste" },
    { to: "/de/wissen", label: "Wissen & Glossar" },
    { to: "/de/ratgeber", label: "Aufbewahrung & Ablage" },
    { to: "/", hash: "faq", label: "Häufige Fragen" },
  ] },
  { title: "Rechtliches", links: [
    { to: "/de/impressum", label: "Impressum" },
    { to: "/de/datenschutz", label: "Datenschutz" },
  ] },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const openFeedback = useFeedbackStore((s) => s.openFeedback);
  const feedbackOpen = useFeedbackStore((s) => s.open);
  return (
    <div className="flex min-h-screen flex-col bg-background pb-[calc(4rem+env(safe-area-inset-bottom,0px))] lg:pb-0">
      <div className="bg-warning px-4 py-2 text-center text-xs text-warning-foreground">
        <Link to="/de/ratgeber" className="underline underline-offset-2">Aufbewahrung</Link>: Originaldatei und erforderliche Anlagen selbst sichern. Für Rechnungen gilt regelmäßig eine Frist von acht Jahren.
      </div>
      <header className="sticky top-0 z-40 border-b border-border bg-card/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 md:gap-6 md:px-6">
          <Link to="/" className="flex shrink-0 items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="Rechnik Startseite">
            <RechnikLogo size="sm" />
          </Link>
          <nav className="hidden gap-1 lg:flex" aria-label="Hauptnavigation">
            {nav.map(({ to, label, icon: Icon }) => (
              <Link key={to} to={to} activeOptions={{ exact: true }}
                className="flex items-center gap-2 rounded-md px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                activeProps={{ className: "bg-secondary text-foreground font-medium" }}>
                <Icon className="h-4 w-4" /> {label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-6 md:py-8">{children}</main>
      <footer className="border-t border-border bg-muted/40">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 md:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <RechnikLogo size="sm" />
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">E-Rechnungen prüfen und erstellen – direkt im Browser, für Selbstständige und kleine Unternehmen.</p>
            <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground"><Lock className="h-3.5 w-3.5 text-success" aria-hidden />Rechnungsdateien bleiben auf Ihrem Gerät</p>
            <a href="https://azna-marketing.com/individuelle-web-apps?ref=rechnik&track=B&source=rechnik-footer" target="_blank" rel="noopener" className="mt-5 block max-w-xs rounded-lg border border-border bg-background/60 p-3 transition-colors hover:border-primary/40">
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Entwicklung &amp; Betrieb</span>
              <img src={aznaLogo.url} alt="AZNA Marketing" width={120} height={30} loading="lazy" className="mt-2 h-6 w-auto object-contain" />
              <span className="mt-1.5 block text-xs text-muted-foreground">Individuelle Web-Apps &amp; Unternehmenswebsites (Frankfurt) ↗</span>
            </a>
          </div>
          {FOOTER_COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-foreground">{column.title}</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link to={link.to} {...("hash" in link ? { hash: link.hash } : {})} className="text-muted-foreground transition-colors hover:text-foreground hover:underline">{link.label}</Link>
                  </li>
                ))}
                {column.title === "Werkzeuge" && <li><a href={KOFI_URL} target="_blank" rel="noopener noreferrer" className="text-muted-foreground transition-colors hover:text-foreground hover:underline">Projekt unterstützen (Ko-fi)</a></li>}
                {column.title === "Rechtliches" && <li><button type="button" onClick={() => openFeedback({ context: "allgemein" })} className="text-muted-foreground transition-colors hover:text-foreground hover:underline">Anonymes Feedback geben</button></li>}
                {column.title === "Rechtliches" && REPO_URL && <li><a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="text-muted-foreground transition-colors hover:text-foreground hover:underline">Quellcode auf GitHub (MIT) ↗</a></li>}
              </ul>
            </nav>
          ))}
        </div>
        <div className="border-t border-border">
          <div className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-4 text-xs text-muted-foreground md:flex-row md:justify-between md:px-6">
            <p>© {new Date().getFullYear()} {OPERATOR.brand} ist ein Angebot von {OPERATOR.company}.</p>
            <p>Technische Anzeige und Prüfung elektronischer Rechnungen. Keine individuelle Rechts- oder Steuerberatung.</p>
          </div>
        </div>
      </footer>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-border bg-card pb-[env(safe-area-inset-bottom,0px)] lg:hidden" aria-label="Mobile Navigation">
        {nav.map(({ to, shortLabel, icon: Icon }) => (
          <Link key={to} to={to} activeOptions={{ exact: true }}
            className="flex flex-col items-center gap-1 px-1 py-2 text-center text-[10px] text-muted-foreground"
            activeProps={{ className: "text-primary font-medium" }}>
            <Icon className="h-5 w-5" /> {shortLabel}
          </Link>
        ))}
      </nav>
      {feedbackOpen && (
        <Suspense fallback={null}>
          <FeedbackDialog />
        </Suspense>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>
    </div>
  );
}
