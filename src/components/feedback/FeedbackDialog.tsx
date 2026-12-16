import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, MessageSquare, ShieldCheck } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { notifyFeedbackFn } from "@/lib/notifications.functions";
import { feedbackMailto, FEEDBACK_EMAIL } from "@/lib/notifications";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { contextLabel, cooldownRemaining, detectPersonalData, FEEDBACK_CATEGORIES, FEEDBACK_MAX_LENGTH, isLikelyBot, markFeedbackSent, validateFeedback, type FeedbackCategory } from "@/lib/feedback";
import { cn } from "@/lib/utils";
import { useFeedbackStore } from "@/store/feedback-store";

const session = () => { try { return window.sessionStorage; } catch { return null; } };

export function FeedbackDialog() {
  const { open, context, category: preset, setOpen } = useFeedbackStore();
  const sendFeedback = useServerFn(notifyFeedbackFn);
  const [category, setCategory] = useState<FeedbackCategory | "">("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [trap, setTrap] = useState("");
  const openedAt = useRef(0);
  const ids = { cat: useId(), msg: useId(), hint: useId(), count: useId(), trap: useId() };

  useEffect(() => {
    if (!open) return;
    setCategory(preset); setMessage(""); setError(""); setSent(false); setBusy(false); setTrap("");
    openedAt.current = Date.now();
  }, [open, preset, context]);

  const pii = detectPersonalData(message);

  async function submit(e: FormEvent) {
    e.preventDefault(); setError("");
    const wait = cooldownRemaining(session(), Date.now());
    if (wait > 0) { setError(`Bitte warten Sie noch ${Math.ceil(wait / 1000)} Sekunden, bevor Sie erneut Feedback senden.`); return; }
    const checked = validateFeedback({ category, message, context });
    if (!checked.ok) { setError(checked.error); return; }
    if (isLikelyBot({ trap, openedAt: openedAt.current, now: Date.now() })) {
      setError("Bitte warten Sie einen Moment und versuchen Sie es erneut.");
      return;
    }
    setBusy(true);
    try {
      const result = await sendFeedback({ data: { ...checked.value, trap, elapsedMs: Math.min(86_400_000, Date.now() - openedAt.current) } });
      if (!result.ok || !result.delivered) {
        setError(result.reason === "rate_limited"
          ? "Gerade gehen viele Rückmeldungen ein. Bitte versuchen Sie es in einer Minute erneut oder schreiben Sie uns per E-Mail."
          : "Ihre Rückmeldung wurde nicht zugestellt. Bitte versuchen Sie es später erneut oder schreiben Sie uns per E-Mail.");
        return;
      }
      markFeedbackSent(session(), Date.now());
      setSent(true);
    } catch {
      setError("Ihre Rückmeldung wurde nicht zugestellt. Bitte versuchen Sie es später erneut oder schreiben Sie uns per E-Mail.");
    } finally { setBusy(false); }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        {sent ? (
          <div role="status" className="py-4 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-success" aria-hidden />
            <DialogTitle className="mt-3">Danke für Ihr Feedback!</DialogTitle>
            <DialogDescription className="mt-2">Es ist ohne Kontaktdaten bei uns angekommen. Wir lesen jede Rückmeldung, können aber nicht antworten – wir wissen ja nicht, von wem sie stammt.</DialogDescription>
            <Button type="button" className="mt-5" onClick={() => setOpen(false)}>Schließen</Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4" noValidate>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2"><MessageSquare className="h-5 w-5 text-primary" aria-hidden /> Anonymes Feedback</DialogTitle>
              <DialogDescription>Ohne Konto, ohne E-Mail. Bereich: <strong className="text-foreground">{contextLabel(context)}</strong></DialogDescription>
            </DialogHeader>
            <div aria-hidden="true" className="sr-only">
              <label htmlFor={ids.trap}>Webseite (bitte leer lassen)</label>
              <input id={ids.trap} name="website" type="text" tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={ids.cat}>Worum geht es?</Label>
              <Select value={category} onValueChange={(v) => setCategory(v as FeedbackCategory)}>
                <SelectTrigger id={ids.cat} aria-required="true"><SelectValue placeholder="Bitte auswählen" /></SelectTrigger>
                <SelectContent>
                  {FEEDBACK_CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {category && <p className="text-xs text-muted-foreground">{FEEDBACK_CATEGORIES.find((c) => c.value === category)?.hint}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={ids.msg}>Ihre Nachricht</Label>
              <Textarea id={ids.msg} rows={5} maxLength={FEEDBACK_MAX_LENGTH} value={message} onChange={(e) => setMessage(e.target.value)} aria-required="true" aria-invalid={pii.length > 0} aria-describedby={`${ids.hint} ${ids.count}`} placeholder="Was hat gut funktioniert, was war unklar?" />
              <div className="flex justify-between gap-3 text-xs">
                <span className={cn(pii.length ? "text-destructive" : "text-muted-foreground")}>{pii.length ? "Bitte E-Mail-Adresse, IBAN oder lange Nummer entfernen." : ""}</span>
                <span id={ids.count} className="shrink-0 text-muted-foreground" aria-live="polite">{message.length} / {FEEDBACK_MAX_LENGTH}</span>
              </div>
            </div>
            <p id={ids.hint} className="flex gap-2 rounded-md bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
              <span>Art, Nachricht, Bereich und Sendezeitpunkt gehen an unseren privaten Telegram-Kanal – keine Rechnung oder Generator-Eingaben. Bitte tragen Sie keine Namen, Rechnungsnummern oder Bankdaten ein. <Link to="/de/datenschutz" className="underline underline-offset-2" onClick={() => setOpen(false)}>Datenschutz</Link></span>
            </p>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <p className="text-xs text-muted-foreground">Alternativ: <a className="underline underline-offset-2" href={feedbackMailto("Rechnik – Feedback", `${contextLabel(context)}\n\n${pii.length ? "" : message}`)}>Per E-Mail an {FEEDBACK_EMAIL}</a>. Dabei sehen wir Ihre E-Mail-Adresse; Ihr Mailprogramm öffnet sich, es wird nicht automatisch gesendet.</p>
            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Abbrechen</Button>
              <Button type="submit" disabled={busy || !category || message.trim().length < 3 || pii.length > 0}>{busy ? "Wird gesendet …" : "Anonym senden"}</Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function FeedbackPrompt({ context, category, text, buttonLabel = "Feedback geben", className }: { context: string; category?: FeedbackCategory; text: string; buttonLabel?: string; className?: string }) {
  const openFeedback = useFeedbackStore((s) => s.openFeedback);
  return (
    <div className={cn("flex flex-col gap-2 rounded-lg border border-dashed border-border p-3 text-sm sm:flex-row sm:items-center sm:justify-between", className)}>
      <p className="flex items-center gap-2 text-muted-foreground"><MessageSquare className="h-4 w-4 shrink-0 text-primary" aria-hidden />{text}</p>
      <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={() => openFeedback(category ? { context, category } : { context })}>{buttonLabel}</Button>
    </div>
  );
}
