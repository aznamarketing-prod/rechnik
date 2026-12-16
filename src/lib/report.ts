import type { IngestedFileInfo } from "@/lib/file-ingestion";
import { TECHNICAL_PRECHECK_DISCLAIMER, type KositResult, type TechnicalAuditReport, type UnifiedInvoice, type ValidationResult } from "@/types/invoice";

/** Non-finite values (missing or malformed amounts) render as "—", never as 0,00. */
export const fmtMoney = (v: number | null | undefined, currency?: string) => {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const f = v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return currency ? `${f} ${currency}` : f;
};

export function buildAuditReport(f: IngestedFileInfo, inv: UnifiedInvoice, v: ValidationResult, kosit: KositResult | null = null) {
  const report: TechnicalAuditReport = {
    fileName: f.name,
    containerSha256: f.containerHash,
    payloadXmlSha256: f.xmlHash,
    isHybridContainer: f.isHybridContainer,
    ...(f.attachmentName ? { extractedAttachmentName: f.attachmentName } : {}),
    checkedAt: v.checkedAt,
    ruleEngineVersion: v.ruleVersion,
    disclaimer: `${TECHNICAL_PRECHECK_DISCLAIMER} Unsignierter Bericht; Prüfzeitpunkt laut lokaler Geräteuhr.`,
    ...(f.isHybridContainer ? {} : { notApplicable: ["PDF/A-3 (reine XML-Datei ohne PDF-Container)"] }),
  };
  return {
    title: "Technischer Prüfbericht mit SHA-256-Prüfsummen und lokalem Prüfzeitpunkt",
    ...report,
    fileSize: f.size,
    invoice: { number: inv.number, syntax: inv.syntax, documentType: inv.documentType, profileId: inv.profileId, profileName: inv.profileName },
    result: overallResult(v, kosit),
    rules: v.results,
    ...(kosit ? { officialValidation: kosit } : {}),
    notChecked: [
      ...(!kosit || kosit.status !== "completed" ? ["XSD", "Profil-Schematron-Regeln"] : []),
      ...(f.isHybridContainer ? ["PDF/A-3-Konformität"] : []),
      "steuerliche Richtigkeit",
      "Kontoinhaberschaft",
    ],
  };
}

/** Top-level verdict combines the local pre-check with a completed official check. */
export function overallResult(v: ValidationResult, kosit: KositResult | null) {
  const officialDone = kosit?.status === "completed";
  if (v.status === "failed" || (!v.valid && !v.hasUnevaluable && v.status !== "not_evaluable") || (officialDone && kosit?.accepted === false)) return "Fehler gefunden";
  if (v.hasUnevaluable || v.status === "not_evaluable") return "Prüfung einzelner Regeln nicht möglich (Werte fehlen oder ungültig)";
  if (officialDone && kosit?.accepted === true) return "Keine Fehlerbefunde in den durchgeführten Prüfungen";
  return "Keine Fehlerbefunde im Schnellcheck (Regelprüfung nicht abgeschlossen)";
}

export function downloadAuditReport(f: IngestedFileInfo, inv: UnifiedInvoice, v: ValidationResult, kosit: KositResult | null = null) {
  const blob = new Blob([JSON.stringify(buildAuditReport(f, inv, v, kosit), null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `pruefbericht-${(inv.number || "rechnung").replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "_").slice(0, 80)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
