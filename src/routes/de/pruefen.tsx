import { createFileRoute } from "@tanstack/react-router";
import { breadcrumbNode, ldScript, webApplicationNode } from "@/lib/seo/structured-data";
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from "react";
import { CheckCircle2, Download, FileCheck2, FileWarning, LoaderCircle, Lock, Upload, Wallet, X } from "lucide-react";
import { PageHeader } from "@/components/layout/AppShell";
import { OfficialKositCheck } from "@/components/invoice/OfficialKositCheck";
import { FeedbackPrompt } from "@/components/feedback/FeedbackDialog";
import { CoffeeTipCard } from "@/components/common/CoffeeTipCard";
import { Button } from "@/components/ui/button";
import { startInvoiceIngestion, type CancellableTask, type IngestionSuccess } from "@/lib/ingestion/run-ingestion";
import { toProcessingError } from "@/lib/processing-error";
import { cn } from "@/lib/utils";
import { useViewerStore } from "@/store/invoice-store";
import { downloadAuditReport, fmtMoney } from "@/lib/report";
import { TECHNICAL_PRECHECK_DISCLAIMER } from "@/types/invoice";

export const Route = createFileRoute("/de/pruefen")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "XRechnung prüfen & öffnen – kostenloser Validator | Rechnik" },
      { name: "description", content: "XRechnung, UBL-/CII-XML und ZUGFeRD-PDFs kostenlos öffnen und mit den gepinnten XSD- und Schematron-Regelwerken von KoSIT, FeRD und OpenPeppol prüfen – lokal im Browser, ohne Datei-Upload." },
      { property: "og:title", content: "XRechnung prüfen & öffnen – kostenloser Validator | Rechnik" },
      { property: "og:description", content: "Rechnungsdateien direkt im Browser auslesen – ohne Übertragung der Datei an einen Server." },
      { property: "og:url", content: "https://rechnik.de/de/pruefen" }, { property: "og:type", content: "website" },
      { property: "og:image", content: "https://rechnik.de/og-image.png" }, { property: "og:image:width", content: "1200" }, { property: "og:image:height", content: "630" }, { name: "twitter:image", content: "https://rechnik.de/og-image.png" }, { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://rechnik.de/de/pruefen" }],
    scripts: [ldScript([
      webApplicationNode({
        name: "Rechnik E-Rechnung-Validator und Viewer",
        path: "/de/pruefen",
        description: "XRechnung, UBL-/CII-XML und ZUGFeRD-/Factur-X-PDFs lokal im Browser öffnen und technisch prüfen.",
        features: ["XRechnung 3.0.2 gegen gepinnte XSD- und Schematron-Regelwerke", "ZUGFeRD 2.5.2 / Factur-X alle Profile von MINIMUM bis EXTENDED", "Peppol BIS Billing 3.0", "Lesbare Rechnungsansicht mit Zahlungsdaten", "Technischer Prüfbericht als JSON-Datei", "Keine Übertragung der Rechnungsdatei an einen Server"],
      }),
      breadcrumbNode([["E-Rechnung prüfen", "/de/pruefen"]]),
    ])],
  }),
  component: ViewerPage,
});

const TABS = ["Rechnungsdaten", "Schnellcheck", "XML-Rohdaten"] as const;
const unitLabels: Record<string, string> = { H87: "Stück", EA: "Stück", HUR: "Stunden", DAY: "Tage", C62: "Einheiten" };

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} Bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function ViewerPage() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Rechnungsdaten");
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const ingestionTask = useRef<CancellableTask<IngestionSuccess> | null>(null);
  const { currentJobId, isProcessing, error, fileInfo, rawXml, invoice, startJob, completeJob, failJob, reset } =
    useViewerStore();
  const validation = useViewerStore((s) => s.validation);
  const kosit = useViewerStore((s) => s.kosit);
  const [reportJobId, setReportJobId] = useState<number | null>(null);

  useEffect(() => () => {
    ingestionTask.current?.cancel();
    if (useViewerStore.getState().activeWorker) useViewerStore.getState().cancelJob();
  }, []);

  const processFile = async (file: File) => {
    ingestionTask.current?.cancel();
    const jobId = startJob();
    const task = startInvoiceIngestion(file, jobId);
    ingestionTask.current = task;
    try {
      const result = await task.promise;
      completeJob(jobId, result);
      setTab("Rechnungsdaten");
    } catch (caught) {
      failJob(jobId, toProcessingError(caught));
    } finally {
      if (ingestionTask.current === task) ingestionTask.current = null;
    }
  };

  const removeFile = () => {
    ingestionTask.current?.cancel();
    ingestionTask.current = null;
    reset();
    setTab("Rechnungsdaten");
  };

  const onInput = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) void processFile(file);
    event.target.value = "";
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file) void processFile(file);
  };

  return (
    <>
      <PageHeader
        title="E-Rechnung lokal öffnen"
        subtitle="XRechnung, XML-Rechnungen (UBL/CII) und ZUGFeRD-/Factur-X-PDFs lokal öffnen und technisch prüfen. Einfache PDFs ohne eingebettete XML-Daten werden nicht unterstützt."
      />
      <div className="mb-3 flex items-center gap-2 rounded-md bg-secondary px-3 py-2 text-xs text-secondary-foreground">
        <Lock className="h-4 w-4 shrink-0 text-primary" />
        Ihre Datei wird ausschließlich lokal im Browser ausgelesen – kein Upload von Rechnungsinhalten, keine Speicherung auf unseren Servern.
      </div>

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "mb-6 rounded-lg border-2 border-dashed bg-card transition-colors",
          dragging ? "border-primary bg-accent" : "border-border",
        )}
      >
        <label className="flex cursor-pointer flex-col items-center justify-center p-8 text-center md:p-12">
          {isProcessing ? (
            <LoaderCircle className="mb-3 h-8 w-8 animate-spin text-primary" aria-label="Datei wird verarbeitet" />
          ) : (
            <Upload className="mb-3 h-8 w-8 text-muted-foreground" />
          )}
          <span className="text-sm font-medium text-foreground">
            {isProcessing ? "Datei wird lokal gelesen …" : "Datei auswählen oder hierher ziehen"}
          </span>
          <span className="mt-1 text-xs text-muted-foreground">PDF mit eingebetteter E-Rechnung oder XML-Datei · bis zu 25 MB</span>
          <input ref={inputRef} type="file" accept=".xml,.pdf,application/xml,text/xml,application/pdf" className="sr-only" onChange={onInput} />
        </label>
      </div>

      <div aria-live="polite">
        {error && (
          <div role="alert" className="mb-6 flex gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-sm text-foreground">
            <FileWarning className="mt-0.5 h-5 w-5 shrink-0 text-destructive" />
            <div><strong className="font-medium">Datei konnte nicht geöffnet werden</strong><p className="mt-1 text-muted-foreground">{error.message}</p></div>
          </div>
        )}
        {fileInfo && (
          <div className="mb-6 flex items-start justify-between gap-4 rounded-lg border border-border bg-card p-4">
            <div className="flex min-w-0 gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">{fileInfo.name}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {formatBytes(fileInfo.size)} · {fileInfo.isHybridContainer ? "Kombinierte Rechnung (PDF zum Lesen mit elektronischen Rechnungsdaten)" : "Elektronische Rechnungsdatei (XML)"}
                </p>
              </div>
            </div>
            <button type="button" onClick={removeFile} className="rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-foreground" aria-label="Datei entfernen">
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      <section className="mb-6 rounded-lg border border-border bg-card p-5">
        <h2 className="mb-3 flex flex-wrap items-center gap-2 text-sm font-semibold text-foreground">
          <Wallet className="h-4 w-4 text-primary" /> Zahlung auf einen Blick
          {invoice?.documentType === "CREDIT_NOTE" && <span className="rounded bg-secondary px-2 py-0.5 text-xs font-semibold text-secondary-foreground">Rechnungskorrektur / Gutschrift</span>}
        </h2>
        <dl className="grid grid-cols-2 gap-3 text-sm md:grid-cols-4">
          <div><dt className="text-xs text-muted-foreground">Rechnungssteller</dt><dd className="font-medium text-foreground">{invoice?.seller.name ?? "—"}</dd></div>
          <div><dt className="text-xs text-muted-foreground">{invoice?.documentType === "CREDIT_NOTE" ? "Gutschriftbetrag" : "Zahlbetrag"}</dt><dd className="font-medium text-foreground">{!invoice ? "—" : Number.isFinite(invoice.totals.payable) ? fmtMoney(invoice.totals.payable, invoice.currency) : "Nicht auswertbar"}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Fällig am</dt><dd className="font-medium text-foreground">{invoice?.payment.dueDate ?? invoice?.payment.termsNote ?? "—"}</dd></div>
          <div><dt className="text-xs text-muted-foreground">{invoice?.payment.account && invoice.payment.account.classification !== "valid-iban" ? "Bankverbindung / Konto" : "Bankverbindung (IBAN)"}{(invoice?.payment.accountCount ?? 0) > 1 ? ` – erste von ${invoice?.payment.accountCount}` : ""}</dt><dd className="break-all font-medium text-foreground">{invoice?.payment.account?.identifier ?? invoice?.payment.iban ?? "—"}</dd></div>
        </dl>
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          {invoice?.documentType === "CREDIT_NOTE" && <>Dieser Beleg ist eine Gutschrift/Rechnungskorrektur. Es besteht in der Regel keine Zahlungsverpflichtung, sondern ein Erstattungs- oder Verrechnungsanspruch. </>}
          {invoice?.payment.account?.classification === "invalid-iban" && invoice.payment.account.issues?.includes("UNSUPPORTED_COUNTRY") && <>Ausländische IBAN: Das Land wird von der automatischen Prüfung nicht unterstützt. Bitte vor der Überweisung mit der Rechnung abgleichen. </>}
          {invoice?.payment.account?.classification === "invalid-iban" && !invoice.payment.account.issues?.includes("UNSUPPORTED_COUNTRY") && <>Die angegebene IBAN ist formal ungültig (Länge, Aufbau oder Prüfziffer). Bitte beim Rechnungssteller nachfragen. </>}
          {invoice?.payment.account?.classification === "other-account-identifier" && <>Die Kontokennung ist keine IBAN. </>}
          {invoice?.payment.account?.classification === "unknown" && <>Die Kontokennung konnte nicht eingeordnet werden. </>}
          {invoice?.payment.payeeName && <>Abweichender Zahlungsempfänger: <strong>{invoice.payment.payeeName}</strong>. </>}
          {invoice?.payment.reference && <>Verwendungszweck: {invoice.payment.reference}. </>}
          {(invoice?.payment.accountCount ?? 0) > 1 && <>Die Rechnung enthält {invoice?.payment.accountCount} Zahlungsanweisungen; angezeigt wird die erste. </>}
          {invoice?.payment.account?.classification === "valid-iban" ? "IBAN-Prüfziffer rechnerisch gültig (MOD-97). Das ersetzt keine Prüfung von Kontoinhaber oder Empfangsberechtigung." : "Zahlungsdaten aus der Rechnung. Kontoinhaber nicht verifiziert."}
        </p>
      </section>

      {invoice && <OfficialKositCheck key={currentJobId} />}
      {invoice && <FeedbackPrompt className="mb-6" context="pruefen_bericht" category="validation_issue" text="Meldung unklar oder Fehlalarm vermutet?" buttonLabel="Anonymes Feedback" />}

      <div className="mb-4 grid grid-cols-3 rounded-md bg-muted p-1" role="tablist" aria-label="Dateiansicht">
        {TABS.map((item) => (
          <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setTab(item)} className={cn("rounded px-2 py-1.5 text-sm", tab === item ? "bg-card font-medium text-foreground shadow-sm" : "text-muted-foreground")}>{item}</button>
        ))}
      </div>
      <div>
        <section className={cn("min-h-64 border-t border-border py-5", tab === "Rechnungsdaten" ? "block" : "hidden")}>
          <h2 className="mb-3 text-sm font-semibold text-foreground">Rechnungsdaten</h2>
          {fileInfo ? (
            <details className="text-xs"><summary className="cursor-pointer text-muted-foreground">Digitaler Prüf-Fingerabdruck (Prüfsummen)</summary>
            <p className="mt-2 leading-relaxed text-muted-foreground">Die Prüfsumme kennzeichnet genau diesen Datenstand. Stimmt sie mit einer früher notierten Prüfsumme überein, ist der Inhalt identisch. Wer die Datei erstellt hat und wann, belegt sie allein nicht; sie ersetzt keine GoBD-konforme Archivierung.</p>
            <dl className="mt-3 space-y-3 text-xs">
              {fileInfo.attachmentName && <div><dt className="text-muted-foreground">Ausgewählter elektronischer Anhang</dt><dd className="mt-1 break-all font-medium text-foreground">{fileInfo.attachmentName}</dd></div>}
              <div><dt className="text-muted-foreground">SHA-256 der Originaldatei</dt><dd className="mt-1 break-all font-mono text-foreground">{fileInfo.containerHash}</dd></div>
              <div><dt className="text-muted-foreground">SHA-256 des XML-Inhalts</dt><dd className="mt-1 break-all font-mono text-foreground">{fileInfo.xmlHash}</dd></div>
              {fileInfo.containerHash === fileInfo.xmlHash && <p className="text-muted-foreground">Bei einer direkt geöffneten XML-Datei sind beide Prüfsummen identisch.</p>}
            </dl>
            </details>
          ) : <p className="text-sm text-muted-foreground">Nach dem Öffnen können Sie hier den digitalen Prüf-Fingerabdruck der Datei einsehen.</p>}
          {invoice && (
            <div className="mt-5 space-y-4 border-t border-border pt-4 text-xs">
              <p className="text-foreground"><strong>{invoice.documentType === "CREDIT_NOTE" ? "Gutschrift" : "Rechnung"} {invoice.number}</strong> vom {invoice.issueDate}</p>
              <div className="grid grid-cols-2 gap-3">
                {([["Rechnungssteller", invoice.seller], ["Rechnungsempfänger", invoice.buyer]] as const).map(([label, p]) => (
                  <div key={label}><p className="text-muted-foreground">{label}</p><p className="font-medium text-foreground">{p.name || "—"}</p>{p.tradingName && p.tradingName !== p.legalRegistrationName && <p className="text-muted-foreground">Handelnd als: {p.tradingName}</p>}<p className="text-muted-foreground">{[p.address.street, [p.address.postalCode, p.address.city].filter(Boolean).join(" "), p.address.countryCode].filter(Boolean).join(", ")}</p>{p.vatId && <p className="text-muted-foreground">USt-IdNr. {p.vatId}</p>}{p.taxNumber && <p className="text-muted-foreground">St.-Nr. {p.taxNumber}</p>}</div>
                ))}
              </div>
              {invoice.buyerReference && <p className="text-muted-foreground">Referenznummer des Kunden: <span className="text-foreground">{invoice.buyerReference}</span></p>}
              {invoice.orderReference && <p className="text-muted-foreground">Bestellnummer: <span className="text-foreground">{invoice.orderReference}</span></p>}
              {invoice.lines.length > 0 && (
                <table className="w-full text-left"><thead className="text-muted-foreground"><tr><th className="py-1">Position</th><th className="text-right">Menge</th><th className="text-right">Netto</th></tr></thead>
                  <tbody>{invoice.lines.map((l) => <tr key={l.id} className="border-t border-border text-foreground"><td className="py-1 pr-2">{l.description || l.id} <span className="text-muted-foreground">({l.vatRate} % Steuer)</span></td><td className="text-right">{Number.isFinite(l.quantity) ? l.quantity.toLocaleString("de-DE", { maximumFractionDigits: 4 }) : "—"} {unitLabels[l.unitCode] ?? l.unitCode}</td><td className="text-right">{fmtMoney(l.netAmount, invoice.currency)}</td></tr>)}</tbody></table>
              )}
              <dl className="space-y-1">
                {([["Summe der Positionen", invoice.totals.lineTotal], ["Nettobetrag", invoice.totals.taxExclusive], ["Umsatzsteuer", invoice.totals.taxTotal], ["Gesamtbetrag (brutto)", invoice.totals.taxInclusive], ["Bereits gezahlt (Vorauszahlung)", invoice.totals.prepaid], ["Rundungsdifferenz", invoice.totals.rounding], ["Zu zahlender Betrag", invoice.totals.payable]] as const).map(([k, v]) => (
                  <div key={k} className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className="shrink-0 font-mono text-foreground">{fmtMoney(v, invoice.currency)}</dd></div>
                ))}
              </dl>
              {invoice.totals.taxTotalAccountingCurrency !== undefined && invoice.totals.taxAccountingCurrency && <p className="text-muted-foreground">Steuerbetrag in zusätzlicher Währung: <span className="font-mono text-foreground">{fmtMoney(invoice.totals.taxTotalAccountingCurrency, invoice.totals.taxAccountingCurrency)}</span></p>}
              <details className="text-xs"><summary className="cursor-pointer text-muted-foreground">Technische Feldbezeichnungen (BT-Codes einblenden)</summary>
                <dl className="mt-3 space-y-2 leading-relaxed">
                  <div><dt className="text-muted-foreground">Erkanntes Format und Profil</dt><dd className="text-foreground">{invoice.syntax} · {invoice.profileName}</dd></div>
                  {invoice.seller.tradingName && <div><dt className="text-muted-foreground">Handelsname Rechnungssteller (BT-28)</dt><dd className="text-foreground">{invoice.seller.tradingName}</dd></div>}
                  {invoice.buyer.tradingName && <div><dt className="text-muted-foreground">Handelsname Rechnungsempfänger (BT-45)</dt><dd className="text-foreground">{invoice.buyer.tradingName}</dd></div>}
                  {invoice.buyerReference && <div><dt className="text-muted-foreground">Käuferreferenz (BT-10)</dt><dd className="text-foreground">{invoice.buyerReference}</dd></div>}
                  {invoice.orderReference && <div><dt className="text-muted-foreground">Bestellreferenz (BT-13)</dt><dd className="text-foreground">{invoice.orderReference}</dd></div>}
                  <div><dt className="text-muted-foreground">Summenfelder</dt><dd className="text-foreground">BT-106 Summe Positionen · BT-109 Netto · BT-110 Umsatzsteuer · BT-112 Brutto · BT-113 Vorauszahlung · BT-114 Rundung · BT-115 Zahlbetrag</dd></div>
                  {invoice.totals.taxTotalAccountingCurrency !== undefined && <div><dt className="text-muted-foreground">Steuerbetrag in Steuerwährung (BT-111)</dt><dd className="text-foreground">{invoice.totals.taxAccountingCurrency}</dd></div>}
                </dl>
              </details>
            </div>
          )}
        </section>

        <section className={cn("min-h-64 border-t border-border py-5", tab === "Schnellcheck" ? "block" : "hidden")}>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-foreground"><FileCheck2 className="h-4 w-4 text-primary" /> Schnellcheck – ausgewählte Struktur- und Rechenprüfungen</h2>
          {validation ? (
            <>
              <p className={cn("mb-3 rounded-md px-3 py-2 text-sm font-medium", validation.status === "failed" ? "bg-destructive/10 text-destructive" : validation.status === "not_evaluable" ? "bg-accent text-accent-foreground" : "bg-primary/10 text-primary")}>
                {validation.status === "failed" ? `${validation.results.filter((x) => x.status === "failed" && x.severity === "error").length} Fehler in den geprüften Regeln` : validation.status === "not_evaluable" ? "Einige Regeln konnten nicht ausgewertet werden" : "Keine Fehler in den geprüften Regeln"}
              </p>
              <details><summary className="mb-3 cursor-pointer text-xs text-muted-foreground">Einzelne Schnellcheck-Regeln</summary><ul className="space-y-2 text-xs">
                {validation.results.map((x) => (
                  <li key={x.ruleId} className="flex gap-2">
                    <span className={cn("mt-0.5 shrink-0 rounded px-1.5 font-mono", x.severity === "info" ? "bg-muted text-muted-foreground" : x.passed ? "bg-primary/10 text-primary" : x.severity === "error" ? "bg-destructive/10 text-destructive" : "bg-accent text-accent-foreground")}>{x.severity === "info" ? "i" : x.status === "not_evaluable" ? "Nicht auswertbar" : x.passed ? "OK" : x.severity === "error" ? "Fehler" : "Hinweis"}</span>
                    <span className="text-foreground"><span className="font-mono text-muted-foreground">{x.ruleId}</span>{x.relatedRule && <span className="font-mono text-muted-foreground"> [Bezug: {x.relatedRule}]</span>} {x.message}</span>
                  </li>
                ))}
              </ul>
              </details>
              <p className="mt-3 text-xs text-muted-foreground">Der Schnellcheck prüft ausgewählte Angaben. Für eine umfassendere technische Prüfung starten Sie die Regelprüfung.</p>
              {fileInfo?.isHybridContainer && <p className="mt-2 text-xs text-muted-foreground">Geprüft wurde der elektronische Rechnungsteil. PDF-Archivierung und Übereinstimmung mit dem sichtbaren Text wurden nicht geprüft.</p>}
              {fileInfo && invoice && <Button type="button" variant="outline" onClick={() => { downloadAuditReport(fileInfo, invoice, validation, kosit); setReportJobId(currentJobId); }} className="mt-4 h-auto max-w-full whitespace-normal py-2 text-xs"><Download className="h-4 w-4" /> Technischen Prüfbericht herunterladen</Button>}
              {reportJobId !== null && reportJobId === currentJobId && <CoffeeTipCard className="mt-4" />}
            </>
          ) : <p className="text-sm text-muted-foreground">Noch keine Datei geprüft.</p>}
          <p className="mt-4 rounded-md bg-muted p-3 text-xs leading-relaxed text-muted-foreground">{TECHNICAL_PRECHECK_DISCLAIMER}</p>
        </section>

        <section className={cn("min-h-64 border-t border-border py-5", tab === "XML-Rohdaten" ? "block" : "hidden")}>
          <h2 className="mb-3 text-sm font-semibold text-foreground">XML-Rohdaten</h2>
          {rawXml ? <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-all rounded-md bg-muted p-3 font-mono text-xs text-foreground">{rawXml}</pre> : <p className="text-sm text-muted-foreground">Das ausgelesene Original-XML wird hier unverändert als Text angezeigt.</p>}
        </section>
      </div>
    </>
  );
}
