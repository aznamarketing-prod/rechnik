import { createFileRoute, Link } from "@tanstack/react-router";
import { breadcrumbNode, ldScript } from "@/lib/seo/structured-data";
import { Archive, ArrowRight, CheckCircle2, ChevronDown, Download, FolderDown, Info, Lock, Trash2, Upload } from "lucide-react";
import { BelegpaketPreviewGraphic, JournalEmptyGraphic, StepBundleArt, StepCollectArt, StepCreateArt } from "@/components/journal/JournalVisuals";
import { useEffect, useMemo, useRef, useState } from "react";
import { PageHeader } from "@/components/layout/AppShell";
import { FeedbackPrompt } from "@/components/feedback/FeedbackDialog";
import { CoffeeTipCard } from "@/components/common/CoffeeTipCard";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { buildBelegpaketAsync, buildJournalCsv, signedAmount, summarizeMonth } from "@/lib/journal/belegpaket";
import {
  clearAllJournal,
  deleteJournalMonth,
  getAllJournalEntries,
  hasJournalConsent,
  importJournalBackup,
  MAX_BACKUP_FILE_BYTES,
  serializeJournalBackup,
  setJournalConsent,
  type JournalInvoiceEntry,
} from "@/lib/journal/journal-db";
import { fmtMoney } from "@/lib/report";

export const Route = createFileRoute("/de/journal")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Lokales Rechnungsjournal & Monats-Belegpaket | Rechnik" },
      { name: "description", content: "Rechnungen optional nur im Browser speichern und monatlich mit Originaldateien, CSV-Journal und Prüfsummen als ZIP herunterladen." },
      { property: "og:title", content: "Lokales Rechnungsjournal & Monats-Belegpaket | Rechnik" },
      { property: "og:description", content: "Freiwilliges lokales Journal und monatliches Belegpaket für den Steuerberater – ohne Rechnungs-Cloud." },
      { property: "og:url", content: "https://rechnik.de/de/journal" }, { property: "og:type", content: "website" },
      { property: "og:image", content: "https://rechnik.de/og-image.png" }, { property: "og:image:width", content: "1200" }, { property: "og:image:height", content: "630" }, { name: "twitter:image", content: "https://rechnik.de/og-image.png" }, { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://rechnik.de/de/journal" }],
    scripts: [ldScript([breadcrumbNode([["Rechnungsjournal", "/de/journal"]])])],
  }),
  component: JournalPage,
});

function downloadFile(data: BlobPart, fileName: string, type: string): void {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const monthLabel = (month: string) => new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric" })
  .format(new Date(`${month}-01T12:00:00`));

function JournalPage() {
  const [consent, setConsent] = useState(false);
  const [entries, setEntries] = useState<JournalInvoiceEntry[]>([]);
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("Ausgeschaltet. Es werden keine Rechnungen gespeichert.");
  const [error, setError] = useState("");
  const [exportedMonth, setExportedMonth] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);

  const refresh = async () => {
    const result = await getAllJournalEntries();
    if (result.ok) {
      setEntries(result.value);
      if (result.skipped > 0) setError(`${result.skipped} gespeicherte ${result.skipped === 1 ? "Rechnung ist" : "Rechnungen sind"} beschädigt oder wurden verändert und ${result.skipped === 1 ? "wird" : "werden"} nicht angezeigt, gezählt oder exportiert.`);
    } else setError("Das lokale Journal konnte nicht gelesen werden. Ihre bereits heruntergeladenen Dateien bleiben unverändert.");
  };

  useEffect(() => {
    const enabled = hasJournalConsent();
    setConsent(enabled);
    if (enabled) {
      setMessage("Eingeschaltet. Neue Rechnungen werden auf diesem Gerät gesammelt.");
      void refresh();
    }
  }, []);

  const months = useMemo(() => [...new Set(entries.map((entry) => entry.month))].sort().reverse(), [entries]);

  const changeConsent = (enabled: boolean) => {
    setError("");
    if (!setJournalConsent(enabled)) {
      setError("Die Einstellung konnte in diesem Browser nicht gespeichert werden.");
      return;
    }
    setConsent(enabled);
    if (enabled) {
      setMessage("Eingeschaltet. Neu heruntergeladene Rechnungen werden auf diesem Gerät gesammelt.");
      void refresh();
    } else {
      setEntries([]);
      setMessage("Ausgeschaltet. Bereits gesammelte Rechnungen bleiben erhalten, bis Sie sie unten löschen.");
    }
  };

  const downloadMonth = async (month: string, csvOnly = false) => {
    setBusy(`${month}-${csvOnly ? "csv" : "zip"}`);
    setError("");
    try {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      if (csvOnly) {
        downloadFile(new TextEncoder().encode(buildJournalCsv(month, entries)) as BlobPart, `Rechnungsjournal_${month}.csv`, "text/csv;charset=utf-8");
        setMessage(`CSV-Journal für ${monthLabel(month)} heruntergeladen.`);
      } else {
        const bytes = await buildBelegpaketAsync(month, entries);
        downloadFile(bytes as BlobPart, `Rechnik_Belegpaket_${month}.zip`, "application/zip");
        setMessage(`Belegpaket für ${monthLabel(month)} heruntergeladen. Bitte bewahren Sie das ZIP zusammen mit Ihren sonstigen Unterlagen auf.`);
      }
      setExportedMonth(month);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Das Belegpaket konnte nicht erstellt werden.");
    } finally { setBusy(""); }
  };

  const exportBackup = async () => {
    setBusy("backup");
    setError("");
    try {
      const result = await getAllJournalEntries();
      if (!result.ok) {
        setError("Die Sicherung konnte nicht gelesen werden.");
      } else if (result.value.length === 0) {
        setError("Es sind noch keine Rechnungen zum Sichern vorhanden.");
      } else {
        const json = serializeJournalBackup(result.value);
        downloadFile(json, `Rechnik_Journal-Sicherung_${new Date().toISOString().slice(0, 10)}.json`, "application/json;charset=utf-8");
        setMessage("Sicherheitskopie heruntergeladen. Die Datei enthält Ihre Rechnungen ohne Passwortschutz – bitte sicher aufbewahren.");
      }
    } catch (caught) {
      setError(caught instanceof Error && caught.name === "JournalBackupTooLargeError" ? caught.message : "Die Sicherung konnte nicht erstellt werden. Möglicherweise reicht der Arbeitsspeicher nicht aus.");
    } finally { setBusy(""); }
  };

  const restoreBackup = async (file: File) => {
    if (!consent) { setError("Schalten Sie zuerst „Rechnungen auf diesem Gerät sammeln“ ein."); return; }
    if (file.size === 0 || file.size > MAX_BACKUP_FILE_BYTES) { setError("Die Sicherungsdatei ist leer oder größer als 120 MB und wurde nicht eingelesen."); return; }
    setBusy("restore");
    setError("");
    try {
      const result = await importJournalBackup(await file.text(), true);
      if (result.ok) {
        setMessage(`${result.value} Einträge aus der Sicherheitskopie eingelesen. Gleiche Einträge wurden ersetzt.`);
        await refresh();
      } else setError(result.reason === "corrupt" ? "Die Sicherung ist beschädigt oder eine Prüfsumme stimmt nicht. Es wurde nichts importiert." : "Die Sicherung konnte nicht importiert werden.");
    } catch { setError("Die Sicherungsdatei konnte nicht gelesen werden."); }
    finally { setBusy(""); }
  };

  const removeMonth = async (month: string) => {
    if (!window.confirm(`Alle Journal-Einträge für ${monthLabel(month)} endgültig löschen? Bereits heruntergeladene Dateien bleiben auf Ihrem Gerät.`)) return;
    setBusy(`delete-${month}`);
    const result = await deleteJournalMonth(month);
    if (result.ok) { setMessage(`Journal-Einträge für ${monthLabel(month)} gelöscht.`); await refresh(); }
    else setError("Der Monat konnte nicht gelöscht werden.");
    setBusy("");
  };

  const removeAll = async () => {
    if (!window.confirm("Alle lokal gespeicherten Rechnungen und Journal-Einträge endgültig löschen?")) return;
    setBusy("clear");
    const result = await clearAllJournal();
    if (result.ok) { setEntries([]); setMessage("Alle lokalen Journal-Daten wurden gelöscht."); }
    else setError("Das Journal konnte nicht gelöscht werden.");
    setBusy("");
  };

  const steps = [
    { Art: StepCreateArt, title: "1. Rechnung erstellen", text: "Sie erstellen wie gewohnt eine Rechnung und laden sie herunter." },
    { Art: StepCollectArt, title: "2. Automatisch einsortiert", text: "Rechnik merkt sich eine Kopie und sortiert sie nach Monat – nur auf diesem Gerät." },
    { Art: StepBundleArt, title: "3. Monat herunterladen", text: "Am Monatsende laden Sie alles als ein Paket herunter und geben es ans Steuerbüro." },
  ];

  return (
    <>
      <PageHeader title="Monatliche Belege & Belegpaket" subtitle="Rechnungen automatisch nach Monat sammeln und mit einem Klick fürs Steuerbüro bündeln – alles bleibt auf Ihrem Gerät." />

      <section aria-labelledby="journal-guide-title" className="mb-8">
        <h2 id="journal-guide-title" className="text-lg font-semibold text-foreground">So einfach geht’s</h2>
        <ol className="mt-4 grid gap-3 sm:grid-cols-3">
          {steps.map(({ Art, title, text }) => (
            <li key={title} className="rounded-xl border border-border bg-card p-4 shadow-soft">
              <div className="rounded-lg bg-muted/50 p-2"><Art className="mx-auto h-24 w-full max-w-[180px]" /></div>
              <h3 className="mt-3 text-sm font-semibold text-foreground">{title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mb-8 rounded-xl border-2 border-primary/20 bg-card p-5 shadow-soft" aria-labelledby="journal-consent-title">
        <div className="flex items-start gap-4">
          <Switch id="journal-consent" checked={consent} onCheckedChange={changeConsent} aria-describedby="journal-consent-help" className="mt-0.5" />
          <div className="min-w-0 flex-1">
            <Label id="journal-consent-title" htmlFor="journal-consent" className="cursor-pointer text-base font-semibold">Rechnungen auf diesem Gerät sammeln</Label>
            <p className="mt-1 text-sm text-muted-foreground">{consent ? "Eingeschaltet – neue Rechnungen werden ab jetzt einsortiert." : "Ausgeschaltet – es wird nichts gespeichert."}</p>
            <ul className="mt-3 grid gap-2 text-sm text-foreground sm:grid-cols-3">
              {["Bleibt auf diesem Gerät", "Kein Konto nötig", "Jederzeit ausschaltbar"].map((item) => (
                <li key={item} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 shrink-0 text-success" />{item}</li>
              ))}
            </ul>
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-primary underline-offset-2 hover:underline">Was genau wird gespeichert?</summary>
              <p id="journal-consent-help" className="mt-2 text-xs leading-relaxed text-muted-foreground">Freiwillig und jederzeit abschaltbar. Die heruntergeladene Rechnungsdatei sowie Rechnungsnummer, Datum, Empfänger, Beträge und eine Prüfsumme werden ohne Passwortschutz im internen Speicher dieses Browsers gesichert – nicht auf unseren Servern oder in einer Cloud. Auch Ihre Zustimmung wird nur auf diesem Gerät gemerkt. Bitte nur auf eigenen Geräten verwenden. Ausschalten stoppt neue Einträge, löscht aber keine vorhandenen. Details in der <Link to="/de/datenschutz" className="underline underline-offset-2">Datenschutzerklärung</Link>.</p>
            </details>
          </div>
        </div>
        <div aria-live="polite"><p className="mt-4 border-t border-border pt-3 text-xs text-muted-foreground" role="status">{message}</p>{error && <p className="mt-3 rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">{error}</p>}</div>
      </section>

      {consent && <section aria-labelledby="journal-months-title" className="mb-8">
        <h2 id="journal-months-title" className="text-lg font-semibold text-foreground">Ihre Monate</h2>
        {months.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-border bg-card p-6 text-center">
            <JournalEmptyGraphic className="mx-auto h-24 w-40" />
            <p className="mt-3 font-medium text-foreground">Noch keine Einträge.</p>
            <p className="mt-1 text-sm text-muted-foreground">Erstellen Sie eine Rechnung und laden Sie sie herunter – sie erscheint dann automatisch hier.</p>
            <Button asChild size="sm" className="mt-4"><Link to="/de/erstellen">Erste Rechnung erstellen <ArrowRight /></Link></Button>
          </div>
        ) : <div className="mt-4 space-y-3">{months.map((month) => {
          const monthEntries = entries.filter((entry) => entry.month === month);
          const summary = summarizeMonth(month, monthEntries);
          return <details key={month} className="group rounded-xl border border-border bg-card p-4 shadow-soft">
            <summary className="cursor-pointer list-none">
              <span className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <span className="flex items-center gap-3"><ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" /><span><strong className="text-foreground">{monthLabel(month)}</strong><span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">{summary.count} {summary.count === 1 ? "Beleg" : "Belege"}</span></span></span>
                <span className="pl-7 text-sm text-muted-foreground sm:pl-0">{fmtMoney(summary.totalNet, "EUR")} netto · {fmtMoney(summary.totalVat, "EUR")} USt · <strong className="text-foreground">{fmtMoney(summary.totalGross, "EUR")} brutto</strong></span>
              </span>
            </summary>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-border pt-4">
              <Button type="button" size="sm" disabled={Boolean(busy)} onClick={() => void downloadMonth(month)}><Download />{busy === `${month}-zip` ? "Wird erstellt …" : "Belegpaket (ZIP) herunterladen"}</Button>
              <Button type="button" variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => void downloadMonth(month, true)}>Nur Übersicht (CSV)</Button>
              <Button type="button" variant="ghost" size="sm" disabled={Boolean(busy)} onClick={() => void removeMonth(month)}><Trash2 /> Monat aus Journal löschen</Button>
            </div>
            {exportedMonth === month && <CoffeeTipCard className="mt-4" title="Monatsunterlagen erledigt?" />}
            <ul className="mt-4 divide-y divide-border border-t border-border text-xs">{monthEntries.map((entry) => <li key={entry.id} className="grid gap-1 py-3 sm:grid-cols-[1fr_auto] sm:gap-4"><span className="min-w-0 break-words text-foreground"><strong>{entry.invoiceNumber}</strong>{entry.documentType === "381" && <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">Korrektur</span>} · {entry.buyerName}<span className="mt-1 block break-all text-muted-foreground">{entry.fileName}</span></span><span className="text-muted-foreground sm:text-right">{entry.issueDate}<strong className="mt-1 block text-foreground">{fmtMoney(signedAmount(entry, entry.totalGross), "EUR")}</strong></span></li>)}</ul>
          </details>;
        })}</div>}
      </section>}

      <section aria-labelledby="journal-package-title" className="mb-8 grid items-center gap-6 rounded-xl border border-border bg-card p-5 md:grid-cols-2">
        <div>
          <h2 id="journal-package-title" className="text-lg font-semibold text-foreground">Was steckt im Belegpaket?</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /><span><strong className="text-foreground">Ihre Rechnungen</strong> – genau die Dateien, die Sie heruntergeladen haben.</span></li>
            <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /><span><strong className="text-foreground">Eine Übersichtstabelle</strong> – lässt sich mit Excel öffnen.</span></li>
            <li className="flex gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" /><span><strong className="text-foreground">Eine Kurzinfo</strong> fürs Steuerbüro.</span></li>
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">Ein einziges ZIP – einfach per E-Mail oder Upload weitergeben.</p>
        </div>
        <BelegpaketPreviewGraphic className="mx-auto w-full max-w-sm" />
      </section>

      <section aria-labelledby="journal-tips-title" className="mb-8 rounded-xl border border-border bg-muted/40 p-5">
        <h2 id="journal-tips-title" className="flex items-center gap-2 text-sm font-semibold text-foreground"><Info className="h-4 w-4 text-primary" /> Gut zu wissen</h2>
        <ul className="mt-3 grid gap-3 text-sm text-muted-foreground md:grid-cols-3">
          <li><strong className="block text-foreground"><FolderDown className="mr-1 inline h-4 w-4" />Wo landen meine Dateien?</strong>In Ihrem gewohnten Download-Ordner. Die Dateinamen beginnen mit Jahr und Monat, z. B. 2026-11_RE-42_Kunde.pdf – so sind sie automatisch sortiert.</li>
          <li><strong className="block text-foreground"><Lock className="mr-1 inline h-4 w-4" />Sieht Rechnik meine Rechnungen?</strong>Nein. Die Daten bleiben in diesem Browser, wir erhalten keine Kopie.</li>
          <li><strong className="block text-foreground"><Archive className="mr-1 inline h-4 w-4" />Ersetzt das meine Ablage?</strong>Nein. Bewahren Sie Rechnungen zusätzlich sicher auf und klären Sie die Aufbewahrung mit Ihrem Steuerbüro. Rechnik ist ein Prüf-, Anzeige- und Erstellungs-Werkzeug – kein GoBD-konformes Revisionsarchiv.</li>
        </ul>
      </section>

      <section className="rounded-xl border border-border bg-card p-5" aria-labelledby="journal-maintenance-title">
        <h2 id="journal-maintenance-title" className="text-sm font-semibold text-foreground">Sicherheitskopie & Gerätewechsel</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">Das Journal liegt in den Website-Daten Ihres Browsers. Wenn Sie die Website-Daten oder den gesamten Browserspeicher löschen, ist auch das Journal weg – das Löschen nur des Verlaufs betrifft es normalerweise nicht. Laden Sie vorher eine Sicherheitskopie herunter – damit können Sie alles auch auf einem neuen Gerät wieder einspielen.</p>
        <p className="mt-2 text-xs text-muted-foreground">Die Datei enthält Ihre Rechnungen ohne Passwortschutz. Bitte sicher aufbewahren.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => void exportBackup()}><Download /> Sicherheitskopie herunterladen</Button>
          <Button type="button" variant="outline" size="sm" disabled={!consent || Boolean(busy)} onClick={() => fileInput.current?.click()}><Upload /> Sicherheitskopie einspielen</Button>
          <input ref={fileInput} type="file" accept=".json,application/json" className="sr-only" aria-label="Sicherheitskopie auswählen" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void restoreBackup(file); }} />
          <Button type="button" variant="ghost" size="sm" disabled={Boolean(busy)} onClick={() => void removeAll()}><Trash2 /> Alle lokalen Rechnungen löschen</Button>
        </div>
        {busy && <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground"><CheckCircle2 className="h-4 w-4" /> Vorgang läuft lokal auf Ihrem Gerät …</p>}
      </section>
      <FeedbackPrompt className="mt-8" context="journal" text="Wie verständlich ist das Journal für Sie?" buttonLabel="Feedback zum Journal" />
    </>
  );
}
