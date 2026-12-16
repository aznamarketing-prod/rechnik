import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, CalendarClock, CheckCircle2, ChevronRight, Info, Mail, RotateCcw, Send, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FeedbackPrompt } from "@/components/feedback/FeedbackDialog";
import { cn } from "@/lib/utils";
import { evaluate, LEGAL_DISCLAIMER, maxSteps, nextQuestion, QUESTIONS, type Answers, type Block, type Frist, type QuestionId, type Tone, type Ziel } from "@/lib/pflicht-check/engine";

const TONE_STYLES: Record<Tone, { box: string; badge: string; icon: typeof CheckCircle2 }> = {
  pflicht: { box: "border-primary/40 bg-primary/5", badge: "bg-primary text-primary-foreground", icon: ShieldAlert },
  frei: { box: "border-success/40 bg-success/5", badge: "bg-success text-success-foreground", icon: CheckCircle2 },
  hinweis: { box: "border-border bg-muted/40", badge: "bg-warning text-warning-foreground", icon: Info },
};

function formatDate(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}.${m}.${y}`;
}

function ResultCard({ label, icon: LabelIcon, block }: { label: string; icon: typeof Mail; block: Block }) {
  const tone = TONE_STYLES[block.tone];
  const ToneIcon = tone.icon;
  return (
    <article className={cn("flex min-w-0 flex-col rounded-xl border p-5", tone.box)}>
      <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground"><LabelIcon className="h-4 w-4" aria-hidden />{label}</p>
      <span className={cn("mt-3 inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium", tone.badge)}><ToneIcon className="h-3.5 w-3.5" aria-hidden />{block.badge}</span>
      <h3 className="mt-3 text-lg font-semibold leading-snug text-foreground">{block.title}</h3>
      <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">{block.text}</p>
      {block.legal && <p className="mt-3 text-xs text-muted-foreground">Rechtsgrundlage: {block.legal}</p>}
      {block.cta && (
        <Button asChild className="mt-4 h-auto w-full whitespace-normal py-2.5 sm:w-fit" variant={block.tone === "pflicht" ? "default" : "outline"}>
          <Link to={block.cta.to}>{block.cta.label}<ArrowRight className="h-4 w-4" aria-hidden /></Link>
        </Button>
      )}
    </article>
  );
}

function FristCard({ frist }: { frist: Frist }) {
  const countdown = frist.expired ? "Abgelaufen" : frist.daysLeft === 0 ? "Heute letzter Tag" : frist.daysLeft === 1 ? "Noch 1 Tag" : `Noch ${frist.daysLeft} Tage`;
  return (
    <article className="rounded-xl border border-border bg-card p-5" aria-labelledby="frist-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="flex shrink-0 flex-col items-center justify-center rounded-lg border border-border bg-muted/50 px-4 py-3 text-center">
          <CalendarClock className="h-5 w-5 text-primary" aria-hidden />
          <span className="mt-1 text-lg font-semibold tabular-nums text-foreground">{formatDate(frist.deadline)}</span>
          <span className={cn("mt-1 rounded-full px-2 py-0.5 text-xs font-medium", frist.expired ? "bg-primary text-primary-foreground" : "bg-warning text-warning-foreground")}>{countdown}</span>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Frist</p>
          <h3 id="frist-title" className="mt-1 text-lg font-semibold text-foreground">{frist.title}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{frist.text}</p>
          <p className="mt-2 text-xs text-muted-foreground">Rechtsgrundlage: § 27 Abs. 38 UStG</p>
        </div>
      </div>
    </article>
  );
}

export function PflichtCheckWizard({ initialZiel }: { initialZiel?: Ziel }) {
  const [answers, setAnswers] = useState<Answers>(initialZiel ? { ziel: initialZiel } : {});
  const [history, setHistory] = useState<QuestionId[]>(initialZiel ? ["ziel"] : []);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);
  const current = nextQuestion(answers);
  const result = useMemo(() => (current === null ? evaluate(answers, new Date()) : null), [answers, current]);

  useEffect(() => {
    if (firstRender.current) { firstRender.current = false; return; }
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [current]);

  const answer = (id: QuestionId, value: string) => {
    setAnswers((a) => ({ ...a, [id]: value }));
    setHistory((h) => [...h, id]);
  };
  const back = () => {
    const last = history[history.length - 1];
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    setAnswers((a) => { const next = { ...a }; delete next[last]; return next; });
  };
  const restart = () => { setAnswers({}); setHistory([]); };

  const total = maxSteps(answers);
  const done = history.length;
  const progress = result ? 100 : Math.round((done / total) * 100);

  return (
    <section aria-label="E-Rechnungspflicht-Check" className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6 md:p-8">
      <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
        <span aria-live="polite">{result ? "Ihr Ergebnis" : `Frage ${done + 1} von höchstens ${total}`}</span>
        {done > 0 && (
          <button type="button" onClick={back} className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-medium text-foreground hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden />Zurück
          </button>
        )}
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label="Fortschritt">
        <div className="h-full rounded-full bg-primary transition-all motion-reduce:transition-none" style={{ width: `${progress}%` }} />
      </div>

      {current && (() => {
        const q = QUESTIONS[current];
        return (
          <fieldset className="mt-6" key={current}>
            <legend className="contents">
              <h2 ref={headingRef} tabIndex={-1} className="scroll-mt-28 text-xl font-semibold tracking-tight text-foreground focus:outline-none sm:text-2xl">{q.title}</h2>
            </legend>
            {q.hint && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{q.hint}</p>}
            <div className="mt-5 grid gap-2.5">
              {q.options.map((o) => (
                <button key={o.value} type="button" onClick={() => answer(current, o.value)}
                  className={cn("group flex w-full items-center gap-3 rounded-xl border border-border bg-background p-4 text-left transition-colors hover:border-primary/60 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", o.value === "unklar" && "border-dashed")}>
                  <span className="flex-1">
                    <span className="block text-sm font-medium text-foreground sm:text-base">{o.label}</span>
                    {o.description && <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground sm:text-sm">{o.description}</span>}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
                </button>
              ))}
            </div>
          </fieldset>
        );
      })()}

      {result && (
        <div className="mt-6 space-y-4">
          <h2 ref={headingRef} tabIndex={-1} className="scroll-mt-28 text-xl font-semibold tracking-tight text-foreground focus:outline-none sm:text-2xl">Das gilt für Sie</h2>
          <div className={cn("grid grid-cols-1 gap-4", result.ausstellung && "md:grid-cols-2")}>
            <ResultCard label="E-Rechnungen empfangen" icon={Mail} block={result.empfang} />
            {result.ausstellung && <ResultCard label="E-Rechnungen ausstellen" icon={Send} block={result.ausstellung} />}
          </div>
          {result.frist && <FristCard frist={result.frist} />}
          {result.notes.length > 0 && (
            <ul className="space-y-1.5 rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
              {result.notes.map((n) => <li key={n} className="flex gap-2"><Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />{n}</li>)}
            </ul>
          )}
          {result.ausstellung && (result.ausstellung.kind === "pflicht" || result.ausstellung.kind === "oeffentlich") && (
            <p className="text-sm text-muted-foreground">Welche Angaben in die Rechnung gehören, zeigt die <Link to="/de/pflichtangaben" className="font-medium text-primary underline underline-offset-4">Checkliste Pflichtangaben</Link>.</p>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" variant="outline" onClick={restart}><RotateCcw className="h-4 w-4" aria-hidden />Anderen Fall prüfen</Button>
          </div>
          <p className="rounded-lg bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground">{LEGAL_DISCLAIMER} Ihre Antworten werden nicht gespeichert und nicht übertragen.</p>
          <FeedbackPrompt context="pflicht_check" text="War der Pflicht-Check verständlich?" buttonLabel="Feedback zum Check" />
        </div>
      )}
    </section>
  );
}
