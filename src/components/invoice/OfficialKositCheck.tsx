import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Copy, Download, FileWarning, LoaderCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { findingHelp, supplierMessage } from "@/lib/zugferd/finding-help";
import { startKositValidation, type KositTask } from "@/lib/kosit/run-kosit";
import { toProcessingError } from "@/lib/processing-error";
import type { KositProgress } from "@/lib/kosit/engine";
import { cn } from "@/lib/utils";
import { useViewerStore } from "@/store/invoice-store";
import type { KositStage } from "@/types/invoice";
import { downloadAuditReport } from "@/lib/report";

const progressLabels: Record<KositProgress, string> = {
  loading: "Die Prüfregeln werden geladen …",
  schema: "Aufbau und Vollständigkeit der Rechnung werden geprüft …",
  en16931: "Die europäischen Rechnungsregeln werden geprüft …",
  xrechnung: "Die Regeln für XRechnung werden geprüft …",
  zugferd: "Die Regeln für ZUGFeRD werden geprüft …",
  peppol: "Die Regeln für Peppol-Rechnungen werden geprüft …",
};

const stageLabels: Record<KositStage, string> = {
  schema: "Schema (XSD)",
  en16931: "EN 16931",
  xrechnung: "XRechnung",
  zugferd: "ZUGFeRD / Factur-X",
  peppol: "Peppol BIS Billing 3.0",
};

export function OfficialKositCheck() {
  const [progress, setProgress] = useState<KositProgress | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyFallback, setCopyFallback] = useState<string | null>(null);
  const taskRef = useRef<KositTask | null>(null);
  const { rawXml, invoice, fileInfo, validation, currentJobId, kosit, kositRunning, kositError, startKosit, completeKosit, failKosit } = useViewerStore();

  useEffect(() => () => taskRef.current?.cancel(), []);

  const run = async () => {
    if (!rawXml || kositRunning) return;
    taskRef.current?.cancel();
    const jobId = currentJobId;
    startKosit(jobId);
    setProgress("loading");
    setCopied(false);
    setCopyFallback(null);
    const task = startKositValidation(rawXml, (value) => {
      if (useViewerStore.getState().currentJobId === jobId) setProgress(value);
    });
    taskRef.current = task;
    try {
      const result = await task.promise;
      completeKosit(jobId, result);
    } catch (error) {
      failKosit(jobId, toProcessingError(error));
    } finally {
      if (taskRef.current === task) taskRef.current = null;
      if (useViewerStore.getState().currentJobId === jobId) setProgress(null);
    }
  };

  const copy = async () => {
    if (!kosit || kosit.status !== "completed") return;
    const text = supplierMessage(useViewerStore.getState().invoice?.number ?? "", kosit);
    try { await navigator.clipboard.writeText(text); setCopied(true); }
    catch { setCopyFallback(text); }
  };
  const warnings = kosit?.findings.filter((finding) => finding.severity === "warning").length ?? 0;
  const errors = kosit?.findings.filter((finding) => finding.severity === "error").length ?? 0;
  const limitedProfile = invoice?.profileName === "MINIMUM" || invoice?.profileName === "BASIC WL";

  return (
    <section className="mb-6 border-y border-border py-5" aria-labelledby="kosit-heading">
      <h3 id="kosit-heading" className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <ShieldCheck className="h-4 w-4 text-primary" /> Technische Regel- & Schemaprüfung
      </h3>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
        Prüft Ihre Rechnung gegen die gepinnten XSD- und Schematron-Regelwerke für XRechnung, ZUGFeRD und Peppol – direkt in Ihrem Browser.
      </p>
      {fileInfo?.isHybridContainer && (
        <div className="mt-3 rounded-md bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
          <strong className="text-foreground">Hinweis zur kombinierten Rechnung:</strong>
          <p className="mt-1">Geprüft wurde der elektronische Rechnungsteil. Ob die PDF-Datei den Archivierungsregeln entspricht und ob sichtbarer Text und elektronische Daten übereinstimmen, wurde nicht geprüft.</p>
        </div>
      )}
      {limitedProfile && (
        <div role="alert" className="mt-3 rounded-md bg-warning p-3 text-xs leading-relaxed text-warning-foreground">
          <strong>Eingeschränktes Profil: {invoice?.profileName}</strong>
          <p className="mt-1">Nach BMF-Verwaltungsauffassung genügen die Profile MINIMUM und BASIC WL regelmäßig nicht den gesetzlichen Anforderungen an eine E-Rechnung im Sinne des § 14 UStG. Eine bestandene technische Profilprüfung ändert daran nichts.</p>
        </div>
      )}
      <Button
        type="button"
        disabled={!rawXml || kositRunning}
        onClick={() => void run()}
        className="mt-3 h-auto min-h-10 max-w-full whitespace-normal px-4 py-2 text-sm"
      >
        {kositRunning ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
        {kositRunning ? "Prüfung läuft …" : kosit ? "Prüfung wiederholen" : "Regelprüfung starten"}
      </Button>
      <div aria-live="polite">
        {kositRunning && progress && <p className="mt-3 text-xs text-muted-foreground">{progressLabels[progress]}</p>}
        {kositError && (
          <div role="alert" className="mt-3 flex gap-2 rounded-md bg-destructive/10 p-3 text-xs text-destructive">
            <FileWarning className="h-4 w-4 shrink-0" /> {kositError.message}
          </div>
        )}
        {kosit?.status === "no_scenario" && (
          <div className="mt-3 rounded-md bg-warning p-3 text-xs leading-relaxed text-warning-foreground">
            <strong>Dieses Profil wird noch nicht unterstützt.</strong>
            <p className="mt-1">Für diesen Rechnungstyp ist noch kein passendes Prüfszenario hinterlegt. Den Schnellcheck können Sie weiterhin separat nutzen.</p>
          </div>
        )}
        {kosit?.status === "completed" && (
          <div className="mt-4">
            <p className={cn("flex items-center gap-2 rounded-md px-3 py-3 text-sm font-medium", !kosit.accepted ? "bg-destructive/10 text-destructive" : warnings || limitedProfile ? "bg-warning text-warning-foreground" : "bg-primary/10 text-primary")}>
              {kosit.accepted && !warnings && !limitedProfile ? <CheckCircle2 className="h-5 w-5 shrink-0" /> : <FileWarning className="h-5 w-5 shrink-0" />}
              {!kosit.accepted ? `${errors} Fehler – Korrektur erforderlich` : warnings ? "Technische Prüfung mit Hinweisen." : limitedProfile ? "Technische Profilprüfung ohne Fehlerbefunde – eingeschränktes Datenprofil." : "Technische Prüfung ohne Fehlerbefunde."}
            </p>
            <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
              <li>Rechnungsformat: {limitedProfile ? "Eingeschränktes Profil (MINIMUM / BASIC WL) – entspricht regelmäßig nicht den Anforderungen an eine strukturierte E-Rechnung nach § 14 UStG" : "Strukturiertes Datenformat nach EN 16931"}</li>
              {fileInfo?.isHybridContainer && <li>Geprüft wurde der elektronische Rechnungsteil. PDF-Archivierung und Übereinstimmung mit dem sichtbaren Text wurden nicht geprüft.</li>}
              <li>Steuersätze, Steuerbefreiungen und Vorsteuerabzug: nicht geprüft</li>
            </ul>
            {(errors > 0 || warnings > 0) && <p className="mt-3 text-sm"><Link to="/de/wissen/$slug" params={{ slug: "xrechnung-fehlermeldung-beheben" }} className="text-primary underline underline-offset-2">Fehlercodes und Korrekturschritte nachschlagen</Link></p>}
            {kosit.findings.filter((finding) => finding.severity !== "info").map((finding, index) => {
              const help = findingHelp(finding);
              return <div key={`${finding.ruleId}-${index}`} className="mt-4 border-b border-border pb-3 text-sm">
                <p className="font-medium text-foreground">{finding.severity === "error" ? "Fehler" : "Hinweis"}: {help.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{help.action}</p>
                <details className="mt-2 text-xs"><summary className="cursor-pointer text-muted-foreground hover:text-foreground">Technische Originalmeldung anzeigen · {finding.ruleId}</summary><div className="mt-2 rounded-md bg-muted p-2.5"><p className="break-words font-mono text-[11px] leading-relaxed text-foreground">{finding.message}</p><p className="mt-1.5 text-[11px] text-muted-foreground">Originalwortlaut des jeweiligen technischen Regelwerks – die europäischen Regeln (EN 16931) sind auf Englisch verfasst.</p></div></details>
              </div>;
            })}
            {(errors > 0 || warnings > 0) && <Button type="button" variant="outline" size="sm" className="mt-4 h-auto max-w-full whitespace-normal py-2" onClick={() => void copy()}><Copy />{copied ? "Nachricht kopiert" : "Nachricht für Rechnungssteller kopieren"}</Button>}
            {copyFallback && <textarea aria-label="Nachricht für Rechnungssteller" readOnly value={copyFallback} className="mt-3 min-h-40 w-full rounded-md border border-border bg-background p-3 text-xs text-foreground" />}
            {fileInfo && invoice && validation && <Button type="button" variant="outline" size="sm" className="mt-3 h-auto max-w-full whitespace-normal py-2" onClick={() => downloadAuditReport(fileInfo, invoice, validation, kosit)}><Download />Prüfbericht herunterladen</Button>}
            <details className="mt-4 text-xs"><summary className="cursor-pointer font-medium text-muted-foreground">Entwickler- & Prüfdetails</summary>
            <p className="mt-2 text-muted-foreground">{kosit.scenarioName} · {kosit.specification}</p>
            <p className="mt-2 break-all text-muted-foreground">Regelpaket {kosit.configurationVersion} · {(kosit.durationMs / 1000).toFixed(1)} Sekunden · Manifest SHA-256: {kosit.manifestSha256}</p>
            {kosit.validator === "peppol" && <p className="mt-2 text-muted-foreground">Prüft die Datei gegen Peppol BIS Billing 3.0 (OpenPeppol-Release 3.0.22: UBL-2.1-Schema, EN-16931-Regeln, Peppol-Regeln inkl. Länderregeln). Es wird nichts über das Peppol-Netz versendet; ob der Empfänger dort registriert ist, wird nicht geprüft. Lokal: XSD-Prüfung per WebAssembly (xmllint), Schematron per SaxonJS · <a className="underline" href="/peppol/3.0.22/NOTICE.txt" target="_blank" rel="noreferrer">Quellen</a></p>}
            {kosit.validator === "kosit" && <p className="mt-2 text-muted-foreground">XRechnung-Spezifikation 3.0.2 · KoSIT-Prüfkonfiguration v2026-08-31 · EN-16931-Regeln 1.3.16 · XRechnung-Schematron 2.6.0. Lokal: XSD-Prüfung per WebAssembly (xmllint), Schematron-Regeln per SaxonJS. Nicht der Java-Referenzvalidator der KoSIT; Ergebnisse können in Einzelfällen abweichen.</p>}
            {kosit.validator === "zugferd" && <p className="mt-2 text-muted-foreground">Prüfartefakte: FeRD / FNFE-MPE, gepinnte Profilregeln ZUGFeRD 2.5 / Factur-X 1.09 (MINIMUM, BASIC) und ZUGFeRD 2.5.2 / Factur-X 1.09.2 (BASIC WL, EN 16931, EXTENDED) (FeRD-Commit 97ba0f3) · <a className="underline" href="/zugferd/2026-11-pinned/LICENSE.txt" target="_blank" rel="noreferrer">Apache-2.0</a> · <a className="underline" href="/zugferd/2026-11-pinned/NOTICE.txt" target="_blank" rel="noreferrer">Quellen & Änderungen</a></p>}
            {(kosit.performedStages ?? ["schema", "en16931", "xrechnung"]).map((stage) => {
              const findings = kosit.findings.filter((finding) => finding.stage === stage);
              return (
                <div key={stage} className="mt-4">
                  <h4 className="text-xs font-semibold text-foreground">{stageLabels[stage]} <span className="font-normal text-muted-foreground">({findings.length} Befunde)</span></h4>
                  {findings.length === 0 ? <p className="mt-1 text-xs text-muted-foreground">Keine Befunde.</p> : (
                    <ul className="mt-2 space-y-2">
                      {findings.map((finding, index) => (
                        <li key={`${finding.ruleId}-${finding.location}-${index}`} className="rounded-md border border-border p-2 text-xs">
                          <span className={cn("mr-2 rounded px-1.5 py-0.5 font-mono", finding.severity === "error" ? "bg-destructive/10 text-destructive" : finding.severity === "warning" ? "bg-warning text-warning-foreground" : "bg-muted text-muted-foreground")}>
                            {finding.severity === "error" ? "Fehler" : finding.severity === "warning" ? "Hinweis" : "Info"}
                          </span>
                          <span className="font-mono text-muted-foreground">{finding.ruleId}</span>
                          <p className="mt-1 leading-relaxed text-foreground">{finding.message}</p>
                          {finding.location && <p className="mt-1 break-all font-mono text-[11px] text-muted-foreground">{finding.location}</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
            </details>
          </div>
        )}
      </div>
    </section>
  );
}
