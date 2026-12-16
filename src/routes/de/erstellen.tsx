import { createFileRoute, Link } from "@tanstack/react-router";
import { breadcrumbNode, ldScript, webApplicationNode } from "@/lib/seo/structured-data";
import { CheckCircle2, Download, FileWarning, LoaderCircle, Lock, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { PageHeader } from "@/components/layout/AppShell";
import { AmountField } from "@/components/generator/AmountField";
import { ProfileManager } from "@/components/generator/ProfileManager";
import { FeedbackPrompt } from "@/components/feedback/FeedbackDialog";
import { CoffeeTipCard } from "@/components/common/CoffeeTipCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { downloadValidatedExport, snapshotGeneratorDraft, hashXml, isExportCurrent, type ValidatedExport } from "@/lib/generator/export";
import { EU_COUNTRY_CODES, PEPPOL_ENDPOINT_SCHEMES, type GeneratorCountryCode, type GeneratorDocumentType, type GeneratorEndpoint, type GeneratorFormat, type GeneratorParty, type GeneratorTaxMode, type GeneratorUnit, type PeppolEndpointScheme } from "@/lib/generator/model";
import { lineNet, MAX_QUANTITY, MAX_UNIT_PRICE, evaluateAmountInput } from "@/lib/generator/calculator";
import { calculateGeneratorTotals, GeneratorValidationError, validateGeneratorDraft, INTRA_COMMUNITY_EXEMPTION, REVERSE_CHARGE_EXEMPTION, serializeXRechnung, SMALL_BUSINESS_EXEMPTION } from "@/lib/generator/xrechnung";
import { serializeCii } from "@/lib/generator/cii";
import { evaluateGirocode } from "@/lib/generator/pdfa3";
import { normalizeLogo } from "@/lib/generator/image-normalizer";
import { buildVerifiedFacturX, loadPdfAAssets } from "@/lib/generator/facturx-export";
import { buildInvoiceFileName } from "@/lib/generator/filename";
import { createJournalEntry, hasJournalConsent, saveJournalEntry } from "@/lib/journal/journal-db";
import { sha256Hex } from "@/lib/hash";
import type { GeneratorDraft } from "@/lib/generator/model";
import { startKositValidation, type KositTask } from "@/lib/kosit/run-kosit";
import { toProcessingError } from "@/lib/processing-error";
import { fmtMoney } from "@/lib/report";
import { cn } from "@/lib/utils";
import { useGeneratorStore, WIZARD_STEPS } from "@/store/invoice-store";

export const Route = createFileRoute("/de/erstellen")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "XRechnung & ZUGFeRD kostenlos erstellen | Rechnik" },
      { name: "description", content: "E-Rechnung nach EN 16931 kostenlos erstellen: ZUGFeRD-PDF, XRechnung oder Peppol – mit § 19 UStG, Reverse Charge, GiroCode und Prüfung vor dem Download." },
      { property: "og:title", content: "XRechnung & ZUGFeRD kostenlos erstellen | Rechnik" },
      { property: "og:description", content: "Geführter Assistent für 19 %, 7 %, § 19 UStG, Reverse Charge und innergemeinschaftliche Lieferungen – mit lokaler Prüfung." },
      { property: "og:url", content: "https://rechnik.de/de/erstellen" }, { property: "og:type", content: "website" },
      { property: "og:image", content: "https://rechnik.de/og-image.png" }, { property: "og:image:width", content: "1200" }, { property: "og:image:height", content: "630" }, { name: "twitter:image", content: "https://rechnik.de/og-image.png" }, { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://rechnik.de/de/erstellen" }],
    scripts: [ldScript([
      webApplicationNode({
        name: "Rechnik E-Rechnung-Generator",
        path: "/de/erstellen",
        description: "Geführter Assistent für ZUGFeRD-PDF (EN 16931), XRechnung (UBL) und Peppol-Rechnungen mit lokaler Prüfung vor dem Download.",
        features: ["PDF/A-3-orientiertes ZUGFeRD-PDF mit eingebetteter geprüfter XML; ohne unabhängigen PDF/A-Konformitätsnachweis", "XRechnung und Peppol BIS 3.0 im UBL-Format", "19 %, 7 %, § 19 UStG, Reverse Charge, innergemeinschaftliche Lieferung", "Rechnungskorrektur (Typ 381)", "Logo, Akzentfarbe und GiroCode (EPC-QR)", "Firmendaten optional nur im eigenen Browser speichern"],
      }),
      breadcrumbNode([["E-Rechnung erstellen", "/de/erstellen"]]),
    ])],
  }),
  component: GeneratorPage,
});

const serializeDraft = (d: GeneratorDraft) => (d.format === "zugferd" ? serializeCii(d) : serializeXRechnung(d));
type GeneratorMode = "standard" | "expert";
const MODE_KEY = "erechnung_generator_mode";
const ExpertContext = createContext(false);
export function plainLabel(label: string, expert: boolean): string {
  if (expert) return label;
  return label.replace(/\s*\((?:BT|BG)-\d+(, optional)?\)/g, (_m, opt: string | undefined) => (opt ? " (optional)" : ""));
}

function TextField({ label, value, onChange, type = "text", hint, required = false, placeholder }: {
  label: string;
  placeholder?: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: "text" | "date" | "email" | "number";
  hint?: string;
  required?: boolean;
}) {
  const id = useId();
  const expert = useContext(ExpertContext);
  return (
    <div>
      <Label htmlFor={id}>{plainLabel(label, expert)}{required && <span className="text-destructive"> *</span>}</Label>
      <Input id={id} type={type} value={value} onChange={(event) => onChange(event.target.value)} className="mt-1.5" {...(placeholder ? { placeholder } : {})} aria-required={required || undefined} aria-describedby={hint ? `${id}-hint` : undefined} inputMode={type === "number" ? "decimal" : undefined} min={type === "number" ? 0 : undefined} step={type === "number" ? "any" : undefined} />
      {hint && <p id={`${id}-hint`} className="mt-1 text-xs leading-relaxed text-muted-foreground">{plainLabel(hint, expert)}</p>}
    </div>
  );
}

function DeliveryDateField({ draft, onChange }: { draft: GeneratorDraft; onChange: (patch: Partial<GeneratorDraft>) => void }) {
  const expert = useContext(ExpertContext);
  const creditNote = draft.documentType === "381";
  const intra = draft.taxMode === "intraCommunity";
  const needsSpecific = creditNote && intra;
  const options: Array<[GeneratorDraft["deliveryDateMode"], string]> = [
    ["issueDate", creditNote ? "Kein eigenes Datum angeben" : "Gleich wie das Rechnungsdatum"],
    ["specific", creditNote ? "Datum der ursprünglichen Lieferung/Leistung angeben" : "Anderes Datum angeben"],
  ];
  return (
    <fieldset className="md:col-span-2 rounded-md border border-border p-3">
      <legend className="px-1 text-sm font-medium text-foreground">Liefer- oder Leistungsdatum{(!creditNote || intra) && <span className="text-destructive"> *</span>}</legend>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {needsSpecific ? "Bei innergemeinschaftlichen Rechnungskorrekturen ist das Datum der ursprünglichen Lieferung erforderlich (BR-IC-11)." : creditNote ? "Optional: Wann wurde die korrigierte Ware geliefert oder die Leistung erbracht?" : "Wann wurde die Ware geliefert oder die Leistung erbracht? Das gehört auf jede Rechnung (§ 14 Abs. 4 Nr. 6 UStG)."}
        {intra && " Bei innergemeinschaftlichen Lieferungen ist das Lieferdatum Pflicht."}
        {expert && " Wird als BT-72 ausgegeben."}
      </p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {options.map(([value, label]) => <label key={value} className={cn("flex cursor-pointer items-start gap-2 rounded-md border p-3 text-sm", (needsSpecific ? "specific" : draft.deliveryDateMode) === value ? "border-primary bg-secondary" : "border-border", needsSpecific && value === "issueDate" && "cursor-not-allowed opacity-60")}>
          <input type="radio" name="delivery-date-mode" value={value} checked={(needsSpecific ? "specific" : draft.deliveryDateMode) === value} disabled={needsSpecific && value === "issueDate"} onChange={() => onChange({ deliveryDateMode: value })} className="mt-0.5" />
          <span className="text-foreground">{label}</span>
        </label>)}
      </div>
      {(draft.deliveryDateMode === "specific" || needsSpecific) && <div className="mt-3 sm:max-w-xs"><TextField label="Liefer-/Leistungsdatum (BT-72)" value={draft.deliveryDate} onChange={(deliveryDate) => onChange({ deliveryDate, deliveryDateMode: "specific" })} type="date" required /></div>}
      {intra && <p className="mt-2 text-xs text-muted-foreground">{expert ? "Die Käuferadresse wird als Lieferanschrift (BG-15) und das Käuferland als Lieferland (BT-80) verwendet." : "Die Käuferadresse wird als Lieferanschrift verwendet."} Abweichende Lieferorte sind nicht enthalten.</p>}
      {creditNote && intra && draft.deliveryDateMode !== "specific" && <p className="mt-2 text-xs text-destructive">Bitte geben Sie das Lieferdatum an.</p>}
    </fieldset>
  );
}

function SelectField({ label, value, onChange, options }: { label: string; value: string; onChange: (value: string) => void; options: Array<[string, string]> }) {
  const id = useId();
  const expert = useContext(ExpertContext);
  return (
    <div>
      <Label htmlFor={id}>{plainLabel(label, expert)}</Label>
      <select id={id} value={value} onChange={(event) => onChange(event.target.value)} className="mt-1.5 h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground">
        {options.map(([option, text]) => <option key={option} value={option}>{text}</option>)}
      </select>
    </div>
  );
}

const schemeLabels: Record<PeppolEndpointScheme, string> = {
  "9930": "9930 – deutsche USt-IdNr.",
  "0204": "0204 – Leitweg-ID (öffentliche Auftraggeber)",
  "0088": "0088 – GLN",
  "0208": "0208 – belgische Unternehmensnummer",
  "9957": "9957 – französische USt-IdNr.",
};

function EndpointFields({ label, endpoint, onChange }: { label: string; endpoint: GeneratorEndpoint; onChange: (endpoint: GeneratorEndpoint) => void }) {
  return (
    <div className="grid gap-4 md:col-span-2 md:grid-cols-2">
      <SelectField label={`${label}: Schema der Peppol-Adresse`} value={endpoint.scheme} onChange={(scheme) => onChange({ ...endpoint, scheme: scheme as PeppolEndpointScheme })} options={PEPPOL_ENDPOINT_SCHEMES.map((scheme) => [scheme, schemeLabels[scheme]])} />
      <TextField label={`${label}: Peppol-Adresse`} value={endpoint.id} onChange={(id) => onChange({ ...endpoint, id })} hint="Nur eintragen, was Ihnen der Empfänger bzw. Ihr Peppol-Anbieter genannt hat. Eine gültige Kennung bedeutet nicht, dass der Empfänger im Peppol-Netz registriert ist." required />
    </div>
  );
}

const countryLabels: Record<GeneratorCountryCode, string> = {
  DE: "Deutschland", AT: "Österreich", BE: "Belgien", BG: "Bulgarien", HR: "Kroatien", CY: "Zypern", CZ: "Tschechien", DK: "Dänemark", EE: "Estland", FI: "Finnland", FR: "Frankreich", GR: "Griechenland", HU: "Ungarn", IE: "Irland", IT: "Italien", LV: "Lettland", LT: "Litauen", LU: "Luxemburg", MT: "Malta", NL: "Niederlande", PL: "Polen", PT: "Portugal", RO: "Rumänien", SK: "Slowakei", SI: "Slowenien", ES: "Spanien", SE: "Schweden",
};

function PartyFields({ title, party, seller, onChange, peppol = false, buyerVatRequired = false, xrechnung = false }: { title: string; party: GeneratorParty; seller: boolean; onChange: (patch: Partial<GeneratorParty>) => void; peppol?: boolean; buyerVatRequired?: boolean; xrechnung?: boolean }) {
  const expertView = useContext(ExpertContext);
  return (
    <fieldset className="rounded-lg border border-border p-4">
      <legend className="px-1 text-sm font-semibold text-foreground">{title}</legend>
      <div className="grid gap-4 md:grid-cols-2">
        <TextField label="Name / Firma" placeholder="z. B. Muster GmbH" value={party.name} onChange={(name) => onChange({ name })} required />
        <TextField label={seller && xrechnung ? "Kontaktperson / Kontaktstelle (BT-41)" : "Kontaktperson (optional)"} required={seller && xrechnung} value={party.contactName} onChange={(contactName) => onChange({ contactName })} />
        <div className="md:col-span-2"><TextField label="Straße und Hausnummer" placeholder="z. B. Musterstraße 12" value={party.street} onChange={(street) => onChange({ street })} required /></div>
        <TextField label="Postleitzahl" placeholder="z. B. 10115" value={party.postalCode} onChange={(postalCode) => onChange({ postalCode })} required />
        <TextField label="Ort" placeholder="z. B. Berlin" value={party.city} onChange={(city) => onChange({ city })} required />
        <TextField label="Elektronische Adresse (E-Mail)" placeholder="z. B. rechnung@beispiel.de" value={party.email} onChange={(email) => onChange({ email })} type="email" hint={peppol ? "Kontakt-E-Mail; die Peppol-Adresse wird separat angegeben." : "Diese E-Mail-Adresse wird in die elektronische Rechnung übernommen."} required />
        <TextField label={seller ? "Telefonnummer (BT-42)" : "Telefonnummer (optional)"} placeholder="z. B. +49 30 1234567" value={party.phone} onChange={(phone) => onChange({ phone })} required={seller} />
        {seller && <>
          <TextField label="USt-IdNr. (falls vorhanden)" placeholder="z. B. DE123456789" value={party.vatId} onChange={(vatId) => onChange({ vatId })} />
          <TextField label="Steuernummer" placeholder="z. B. 12/345/67890" value={party.taxNumber} onChange={(taxNumber) => onChange({ taxNumber })} hint={expertView ? "Erforderlich ohne USt-IdNr.; dient dann zusätzlich als Verkäuferkennung (BT-29) und Steuerregistrierung (BT-32)." : "Erforderlich, wenn Sie keine Umsatzsteuer-Identifikationsnummer haben."} />
        </>}
        {!seller && <>
          {(expertView || buyerVatRequired || party.countryCode !== "DE") && <TextField label="USt-IdNr. des Käufers (BT-48)" value={party.vatId} onChange={(vatId) => onChange({ vatId })} required={buyerVatRequired} hint={buyerVatRequired ? "Für die gewählte Steuerbehandlung erforderlich; das Finanzamt oder die Gültigkeit wird nicht geprüft." : "Optional bei normalen inländischen Rechnungen."} />}
          {(expertView || party.countryCode !== "DE") && <SelectField label="Käuferland" value={party.countryCode} onChange={(countryCode) => onChange({ countryCode: countryCode as GeneratorCountryCode })} options={EU_COUNTRY_CODES.map((code) => [code, `${countryLabels[code]} (${code})`])} />}
        </>}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{seller ? "Ihr Unternehmenssitz ist Deutschland." : "Für Kunden in anderen EU-Ländern finden Sie die passenden Steueroptionen in der Ansicht „Experte“."}</p>
    </fieldset>
  );
}

const TAX_STEP_PATTERN = /Innergemeinschaftliche|außerhalb Deutschlands|USt-IdNr\. \(BT-48\)|zum ausgewählten Land/;
export function stepOfIssue(issue: string): number {
  if (/^Position \d|Rechnungsposition/.test(issue)) return 1;
  if (TAX_STEP_PATTERN.test(issue)) return 2;
  if (/IBAN/.test(issue)) return 3;
  return 0;
}

function GeneratorPage() {
  const { step, revision, setStep, draft, updateDraft, updateParty, updateLine, setTaxMode, addLine, removeLine, resetDraft } = useGeneratorStore();
  const [amountEdits, setAmountEdits] = useState<Record<string, { raw: string; error: string | undefined }>>({});
  const amountIssues = draft.lines.flatMap((line, index) => ["quantity", "unitNetPrice"].flatMap((field) => {
    const error = amountEdits[`${line.id}-${field}`]?.error;
    return error ? [`Position ${index + 1}: ${error}`] : [];
  }));
  const editAmount = (index: number, field: "quantity" | "unitNetPrice", raw: string) => {
    const line = draft.lines[index];
    if (!line) return;
    const result = evaluateAmountInput(raw, field === "quantity" ? MAX_QUANTITY : MAX_UNIT_PRICE);
    setAmountEdits((previous) => ({ ...previous, [`${line.id}-${field}`]: { raw, error: result.ok ? undefined : result.reason } }));
    // Invalid input leaves the previous amount intact, but bumps the revision to re-lock any export.
    updateLine(index, { [field]: result.ok ? result.value : line[field] });
  };
  const [issues, setIssues] = useState<string[]>([]);
  const [stepBlock, setStepBlock] = useState<string[]>([]);
  const [checking, setChecking] = useState(false);
  const [validated, setValidated] = useState<ValidatedExport | null>(null);
  const taskRef = useRef<KositTask | null>(null);
  const [mode, setModeState] = useState<GeneratorMode>("standard");
  useEffect(() => { try { if (localStorage.getItem(MODE_KEY) === "expert") setModeState("expert"); } catch { /* storage unavailable */ } }, []);
  const setMode = (next: GeneratorMode) => { setModeState(next); try { localStorage.setItem(MODE_KEY, next); } catch { /* storage unavailable */ } };
  const expert = mode === "expert";
  const ADVANCED_TAX: GeneratorTaxMode[] = ["reverseCharge", "intraCommunity"];

  useEffect(() => () => taskRef.current?.cancel(), []);

  const xml = useMemo(() => {
    try { return serializeDraft(draft); } catch { return ""; }
  }, [draft]);
  const totals = calculateGeneratorTotals(draft);
  const draftIssues = useMemo(() => validateGeneratorDraft(draft), [draft]);
  const canDownload = amountIssues.length === 0 && isExportCurrent(validated, xml, revision);
  const girocode = draft.format === "zugferd" ? evaluateGirocode(draft, totals.payable) : null;
  const staleValidation = Boolean(validated && (validated.revision !== revision || validated.xml !== xml));
  const validatedWarnings = validated?.result.findings.filter((finding) => finding.severity === "warning").length ?? 0;

  const check = async () => {
    if (amountIssues.length) { setIssues(amountIssues); return; }
    taskRef.current?.cancel();
    setIssues([]);
    setChecking(true);
    const checkRevision = useGeneratorStore.getState().revision;
    const draftSnapshot = snapshotGeneratorDraft(draft);
    let serialized: string;
    try {
      serialized = serializeDraft(draftSnapshot);
    } catch (error) {
      setIssues(error instanceof GeneratorValidationError ? error.issues : [error instanceof RangeError ? error.message : "Die Rechnungsdaten konnten nicht vorbereitet werden."]);
      setChecking(false);
      return;
    }
    const snapshotBytes = new TextEncoder().encode(serialized);
    const task = startKositValidation(serialized);
    taskRef.current = task;
    try {
      const [result, xmlSha256] = await Promise.all([task.promise, hashXml(serialized)]);
      if (taskRef.current !== task) return;
      if (useGeneratorStore.getState().revision === checkRevision) {
        setValidated({ draftSnapshot, revision: checkRevision, xml: serialized, xmlBytes: snapshotBytes, xmlSha256, result });
        if (result.status !== "completed") setIssues(["Für die erzeugte Datei wurde kein passendes Prüfszenario gefunden."]);
      } else {
        setValidated(null);
        setIssues(["Die Angaben wurden während der Prüfung geändert. Bitte prüfen Sie die aktuelle XML-Datei erneut."]);
      }
    } catch (error) {
      if (taskRef.current === task) setIssues([toProcessingError(error).message]);
    } finally {
      if (taskRef.current === task) {
        taskRef.current = null;
        setChecking(false);
      }
    }
  };

  const [downloadedRevision, setDownloadedRevision] = useState<number | null>(null);
  /** The download notice belongs to one checked revision; any edit hides it. */
  const downloadedOnce = downloadedRevision !== null && downloadedRevision === revision && !staleValidation;
  const setDownloadedOnce = (done: boolean) => setDownloadedRevision(done ? useGeneratorStore.getState().revision : null);
  const [lastFileName, setLastFileName] = useState("");
  const [journalState, setJournalState] = useState<{ kind: "off" | "saving" | "saved" | "error"; month?: string }>({ kind: "off" });

  /** One PDF per checked revision: repeated clicks reuse the same bytes and checksum instead of re-rendering with a new timestamp. */
  const pdfCache = useRef<{ revision: number; xmlSha256: string; pdf: Uint8Array; sha256: string } | null>(null);

  const recordInJournal = async (bytes: Uint8Array, fileName: string, sha256: string) => {
    if (!hasJournalConsent()) { setJournalState({ kind: "off" }); return; }
    setJournalState({ kind: "saving", month: draft.issueDate.slice(0, 7) });
    const entry = createJournalEntry({ draft, totals, fileName, bytes, sha256 });
    const result = await saveJournalEntry(entry, true);
    setJournalState(result.ok ? { kind: "saved", month: entry.month } : { kind: "error", month: entry.month });
  };

  const download = async () => {
    if (!validated || amountIssues.length) return;
    setDownloadedOnce(false);
    setJournalState({ kind: "off" });
    const fileName = buildInvoiceFileName({ issueDate: draft.issueDate, invoiceNumber: draft.invoiceNumber, buyerName: draft.buyer.name, format: draft.format });
    if (draft.format === "zugferd") {
      const live = () => ({ xml, revision: useGeneratorStore.getState().revision });
      if (!isExportCurrent(validated, live().xml, live().revision)) { setIssues(["Die Angaben wurden geändert. Bitte prüfen Sie die aktuelle Rechnung erneut."]); return; }
      try {
        const cached = pdfCache.current;
        let pdf: Uint8Array;
        let pdfSha256: string;
        if (cached && cached.revision === validated.revision && cached.xmlSha256 === validated.xmlSha256) {
          pdf = cached.pdf;
          pdfSha256 = cached.sha256;
        } else {
          pdf = await buildVerifiedFacturX(validated.draftSnapshot, validated.xmlBytes, validated.xmlSha256, await loadPdfAAssets());
          pdfSha256 = await sha256Hex(pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength) as ArrayBuffer);
          pdfCache.current = { revision: validated.revision, xmlSha256: validated.xmlSha256, pdf, sha256: pdfSha256 };
        }
        const buffer = pdf.buffer.slice(pdf.byteOffset, pdf.byteOffset + pdf.byteLength) as ArrayBuffer;
        const now = live();
        if (!isExportCurrent(validated, now.xml, now.revision)) { setIssues(["Die Angaben wurden geändert. Bitte prüfen Sie die aktuelle Rechnung erneut."]); return; }
        const url = URL.createObjectURL(new Blob([buffer], { type: "application/pdf" }));
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setLastFileName(fileName);
        setDownloadedOnce(true);
        await recordInJournal(pdf, fileName, pdfSha256);
      } catch (error) { setIssues([toProcessingError(error).message]); }
      return;
    }
    const downloaded = await downloadValidatedExport(validated, draft.invoiceNumber, () => ({ xml, revision: useGeneratorStore.getState().revision }), fileName);
    if (!downloaded) setIssues(["Die Angaben wurden geändert. Bitte prüfen Sie die aktuelle XML-Datei erneut."]);
    else {
      setLastFileName(fileName);
      setDownloadedOnce(true);
      await recordInJournal(validated.xmlBytes, fileName, validated.xmlSha256);
    }
  };

  const reset = () => {
    taskRef.current?.cancel();
    taskRef.current = null;
    setValidated(null);
    setAmountEdits({});
    setIssues([]);
    setChecking(false);
    setDownloadedOnce(false);
    setLastFileName("");
    setJournalState({ kind: "off" });
    resetDraft();
  };

  return (
    <ExpertContext.Provider value={expert}>
      <PageHeader title="E-Rechnung erstellen" subtitle="Rechnung oder Rechnungskorrektur Schritt für Schritt erstellen – direkt auf Ihrem Gerät und in Euro." />
      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-secondary-foreground"><Lock className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />Rechnungsdaten bleiben lokal in Ihrem Browser</span>
        <details className="w-full text-muted-foreground"><summary className="cursor-pointer">Was ist enthalten?</summary><p className="mt-2 leading-relaxed">Rechnung (380) und Rechnungskorrektur (381), EUR, deutscher Verkäufer, Käufer in Deutschland oder der EU. Steuern: 19 %/7 % auch gemischt, § 19 UStG, Reverse Charge und innergemeinschaftliche Lieferung. Formate: ZUGFeRD-PDF (Profil EN 16931, PDF/A-3-orientiert; ohne unabhängigen Konformitätsnachweis), XRechnung 3.0 oder Peppol BIS Billing 3.0 (UBL-XML). Nicht enthalten: Peppol-Versand, Export außerhalb der EU, Differenzbesteuerung und Anzahlungen. Vorlagen werden nur nach Ihrer ausdrücklichen Zustimmung unverschlüsselt in diesem Browser gespeichert.</p></details>
      </div>

      <div role="radiogroup" aria-label="Ansicht" className="mb-6 grid grid-cols-2 gap-2 rounded-lg border border-border bg-card p-1.5">
        {([["standard", "Einfach", "Nur das Nötigste, ohne Fachcodes"], ["expert", "Experte", "Peppol, Reverse Charge, EU, BT-Codes"]] as Array<[GeneratorMode, string, string]>).map(([value, label, help]) => (
          <button key={value} type="button" role="radio" aria-checked={mode === value} onClick={() => setMode(value)} className={cn("rounded-md px-3 py-2 text-left transition-colors", mode === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
            <span className="block text-sm font-medium">{label}</span><span className="block text-xs opacity-80">{help}</span>
          </button>
        ))}
      </div>

      <ol className="mb-6 grid grid-cols-5 gap-1 md:gap-2" aria-label="Assistentenschritte">
        {WIZARD_STEPS.map((label, index) => (
          <li key={label}>
            <button type="button" onClick={() => { setStepBlock([]); setStep(index); }} aria-current={index === step ? "step" : undefined} className={cn("h-full min-h-12 w-full rounded-md border px-2 py-2 text-left text-xs transition-colors", index === step ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:text-foreground")}>
              <span className="block font-mono">{index + 1}{index < 4 && index !== step && !draftIssues.some((issue) => stepOfIssue(issue) === index) ? " ✓" : ""}</span><span className="mt-1 hidden md:block">{label}</span>
            </button>
          </li>
        ))}
      </ol>

      <section className="rounded-lg border border-border bg-card p-4 md:p-6" aria-labelledby="generator-step-title">
        <h2 id="generator-step-title" className="mb-5 text-lg font-semibold text-foreground">{WIZARD_STEPS[step] ?? WIZARD_STEPS[0]}</h2>

        {step === 0 && <div className="space-y-5">
          <div id="vorlagen" tabIndex={-1} className="scroll-mt-24 outline-none"><ProfileManager draft={draft} onLoadSeller={(party, iban, branding) => { updateParty("seller", party); updateDraft({ iban, accentColor: branding.accentColor, girocode: branding.girocode, logo: branding.logo }); }} onLoadCustomer={(party) => updateParty("buyer", party)} /></div>
          <fieldset className="rounded-lg border border-border p-4">
            <legend className="px-1 text-sm font-semibold text-foreground">Dokumentart</legend>
            <div className="grid gap-3 md:grid-cols-2">
              {([
                ["380", "Rechnung", "Normale Leistungs- oder Warenrechnung."],
                ["381", "Rechnungskorrektur / kaufmännische Gutschrift", expert ? "Korrektur Ihrer eigenen Rechnung (§ 17 UStG, § 31 Abs. 5 UStDV). Gutschriften des Empfängers nach § 14 Abs. 2 UStG (Typ 389) werden nicht unterstützt." : "Korrigieren Sie eine bereits ausgestellte eigene Rechnung, zum Beispiel bei einem falschen Betrag."],
              ] as Array<[GeneratorDocumentType, string, string]>).map(([value, label, help]) => <label key={value} className={cn("flex cursor-pointer gap-3 rounded-md border p-3", draft.documentType === value ? "border-primary bg-secondary" : "border-border")}>
                <input type="radio" name="document-type" value={value} checked={draft.documentType === value} onChange={() => updateDraft({ documentType: value, ...(value === "381" && draft.taxMode === "intraCommunity" ? { deliveryDateMode: "specific" } : {}) })} className="mt-1" />
                <span><span className="block text-sm font-medium text-foreground">{label}</span><span className="mt-1 block text-xs text-muted-foreground">{help}</span></span>
              </label>)}
            </div>
          </fieldset>
          {draft.documentType === "381" && <p role="note" className="rounded-md bg-warning p-3 text-sm leading-relaxed text-warning-foreground">Kaufmännische Gutschrift: Geben Sie Mengen und Korrekturbeträge positiv ein. Typ 381 kennzeichnet die Minderung der ursprünglichen Rechnung. Dies ist keine Abrechnungsgutschrift des Kunden (Typ 389).</p>}
          <fieldset className="rounded-lg border border-border p-4">
            <legend className="px-1 text-sm font-semibold text-foreground">Rechnungsformat</legend>
            <div className="grid gap-3 md:grid-cols-3">
              {([
                ["zugferd", "ZUGFeRD-PDF (Standard für Unternehmen)", "Lesbares PDF mit eingebetteten Rechnungsdaten – ideal für Geschäftskunden."],
                ["xrechnung", "XRechnung (speziell für Behörden)", "Reine XML-Rechnungsdatei, z. B. für Portale der öffentlichen Hand."],
                ["peppol", "Peppol BIS Billing 3.0", "Wenn Ihr Kunde ausdrücklich eine Peppol-Rechnung verlangt. Die Datei wird nur erstellt und geprüft, nicht über Peppol versendet."],
              ] as Array<[GeneratorFormat, string, string]>).filter(([value]) => value !== "peppol" || expert || draft.format === "peppol").map(([value, label, help]) => <label key={value} className={cn("flex cursor-pointer gap-3 rounded-md border p-3", draft.format === value ? "border-primary bg-secondary" : "border-border")}>
                <input type="radio" name="format" value={value} checked={draft.format === value} onChange={() => updateDraft({ format: value })} className="mt-1" />
                <span><span className="block text-sm font-medium text-foreground">{label}</span><span className="mt-1 block text-xs text-muted-foreground">{help}</span></span>
              </label>)}
            </div>
            {draft.format === "peppol" && <div className="mt-4 grid gap-4 md:grid-cols-2">
              <EndpointFields label="Verkäufer (BT-34)" endpoint={draft.sellerEndpoint} onChange={(sellerEndpoint) => updateDraft({ sellerEndpoint })} />
              <EndpointFields label="Käufer (BT-49)" endpoint={draft.buyerEndpoint} onChange={(buyerEndpoint) => updateDraft({ buyerEndpoint })} />
            </div>}
          </fieldset>
          <fieldset className="rounded-lg border border-border p-4">
            <legend className="px-1 text-sm font-semibold text-foreground">Rechnungsdaten</legend>
            <div className="grid gap-4 md:grid-cols-2">
              <TextField label={draft.documentType === "381" ? "Nummer der Rechnungskorrektur (BT-1)" : "Rechnungsnummer (BT-1)"} placeholder="z. B. RE-2026-0001" value={draft.invoiceNumber} onChange={(invoiceNumber) => updateDraft({ invoiceNumber })} required />
              <TextField label={expert ? (draft.format === "peppol" ? "Käuferreferenz (BT-10)" : "Käuferreferenz / Leitweg-ID (BT-10)") : "Bestell- oder Referenznummer des Kunden"} value={draft.buyerReference} onChange={(buyerReference) => updateDraft({ buyerReference })} hint={draft.format === "peppol" ? "Vom Kunden genannte Referenz. Bei Rechnungen zwischen deutschen Unternehmen Pflicht. Die Peppol-Adresse oben ist ein eigenes Feld." : draft.format === "zugferd" ? "Optional: Referenz, die Ihr Kunde auf der Rechnung sehen möchte." : "Bei Behörden tragen Sie hier die Leitweg-ID ein, die Sie vom Empfänger erhalten haben. Bei Unternehmen verwenden Sie die gewünschte Bestell- oder Kundenreferenz."} required={draft.format !== "zugferd"} />
              <TextField label={draft.documentType === "381" ? "Ausstellungsdatum (BT-2)" : "Rechnungsdatum (BT-2)"} value={draft.issueDate} onChange={(issueDate) => updateDraft({ issueDate })} type="date" required />
              {draft.documentType === "380" && <TextField label="Fälligkeitsdatum (BT-9)" value={draft.dueDate} onChange={(dueDate) => updateDraft({ dueDate })} type="date" required />}
              {draft.documentType === "381" && <>
                <TextField label="Ursprüngliche Rechnungsnummer (BT-25)" value={draft.precedingInvoiceNumber} onChange={(precedingInvoiceNumber) => updateDraft({ precedingInvoiceNumber })} required />
                {expert && <TextField label="Ursprüngliches Rechnungsdatum (BT-26, optional)" value={draft.precedingInvoiceDate} onChange={(precedingInvoiceDate) => updateDraft({ precedingInvoiceDate })} type="date" />}
              </>}
              <DeliveryDateField draft={draft} onChange={updateDraft} />
              {expert && <div className="md:col-span-2"><TextField label="Bestellreferenz (BT-13, optional)" value={draft.orderReference} onChange={(orderReference) => updateDraft({ orderReference })} /></div>}
            </div>
          </fieldset>
          <PartyFields title="Verkäufer / Rechnungssteller" party={draft.seller} seller xrechnung={draft.format === "xrechnung"} peppol={draft.format === "peppol"} onChange={(patch) => updateParty("seller", patch)} />
          <PartyFields title="Käufer / Rechnungsempfänger" party={draft.buyer} seller={false} peppol={draft.format === "peppol"} buyerVatRequired={draft.taxMode === "reverseCharge" || draft.taxMode === "intraCommunity"} onChange={(patch) => updateParty("buyer", patch)} />
        </div>}

        {step === 1 && <div className="space-y-4">
          {draft.lines.map((line, index) => <fieldset key={line.id} className="rounded-lg border border-border p-4">
            <legend className="px-1 text-sm font-semibold text-foreground">Position {index + 1}</legend>
            <div className="grid gap-4 md:grid-cols-4">
              <div className="md:col-span-4"><TextField label="Bezeichnung der Leistung / Ware (BT-153)" placeholder="z. B. Beratung im Dezember" value={line.description} onChange={(description) => updateLine(index, { description })} required /></div>
              <AmountField label={plainLabel("Menge (BT-129)", expert)} raw={amountEdits[`${line.id}-quantity`]?.raw ?? String(line.quantity)} error={amountEdits[`${line.id}-quantity`]?.error} onChange={(raw) => editAmount(index, "quantity", raw)} />
              <SelectField label="Einheit (BT-130)" value={line.unitCode} onChange={(unitCode) => updateLine(index, { unitCode: unitCode as GeneratorUnit })} options={[["H87", expert ? "Stück (H87)" : "Stück"], ["HUR", expert ? "Stunde (HUR)" : "Stunde"], ["DAY", expert ? "Tag (DAY)" : "Tag"], ["C62", expert ? "Einheit (C62)" : "Einheit"]]} />
              <AmountField label={plainLabel("Nettopreis je Einheit (BT-146)", expert)} raw={amountEdits[`${line.id}-unitNetPrice`]?.raw ?? String(line.unitNetPrice)} error={amountEdits[`${line.id}-unitNetPrice`]?.error} onChange={(raw) => editAmount(index, "unitNetPrice", raw)} />
              <div className="flex items-end justify-between gap-2">
                <div><span className="text-xs text-muted-foreground">Netto gesamt</span><p className="mt-1 text-sm font-medium text-foreground">{fmtMoney(lineNet(line.quantity, line.unitNetPrice), "EUR")}</p></div>
                <Button type="button" variant="ghost" size="icon" disabled={draft.lines.length === 1} onClick={() => { setAmountEdits((previous) => { const next = { ...previous }; delete next[`${line.id}-quantity`]; delete next[`${line.id}-unitNetPrice`]; return next; }); removeLine(index); }} aria-label={`Position ${index + 1} entfernen`}><Trash2 className="h-4 w-4" /></Button>
              </div>
            </div>
          </fieldset>)}
          <Button type="button" variant="outline" onClick={addLine}><Plus className="h-4 w-4" /> Position hinzufügen</Button>
        </div>}

        {step === 2 && <div className="space-y-5">
          <fieldset>
            <legend className="text-sm font-semibold text-foreground">Steuerbehandlung</legend>
            <div className="mt-3 space-y-2">
              {([
                ["standard19", "Regelsteuersatz 19 % / gemischte Steuersätze", "Standardmäßig 19 %; einzelne Positionen können darunter auf 7 % gestellt werden."],
                ["reduced7", "Ermäßigter Steuersatz 7 %", "Standardmäßig 7 %; einzelne Positionen können auf 19 % gestellt werden."],
                ["smallBusiness", "Kleinunternehmer nach § 19 UStG", SMALL_BUSINESS_EXEMPTION],
                ["reverseCharge", "Reverse Charge (Steuerschuldnerschaft des Leistungsempfängers)", `${REVERSE_CHARGE_EXEMPTION} USt-IdNr. des Käufers erforderlich.`],
                ["intraCommunity", "Steuerfreie innergemeinschaftliche Lieferung", `${INTRA_COMMUNITY_EXEMPTION} Käuferland außerhalb Deutschlands, USt-IdNr. und Lieferdatum (im ersten Schritt) erforderlich.`],
              ] as Array<[GeneratorTaxMode, string, string]>).filter(([value]) => expert || !ADVANCED_TAX.includes(value) || draft.taxMode === value).map(([value, label, help]) => <label key={value} className={cn("flex cursor-pointer gap-3 rounded-md border p-3", draft.taxMode === value ? "border-primary bg-secondary" : "border-border")}>
                <input type="radio" name="tax-mode" value={value} checked={draft.taxMode === value} onChange={() => { setTaxMode(value); if (value === "intraCommunity" && draft.documentType === "381") updateDraft({ deliveryDateMode: "specific" }); }} className="mt-1" />
                <span><strong className="block text-sm text-foreground">{label}</strong><span className="mt-1 block text-xs text-muted-foreground">{help}</span></span>
              </label>)}
            </div>
            {draft.documentType === "381" && draft.taxMode === "intraCommunity" && <p className="rounded-md bg-warning p-3 text-sm text-warning-foreground">Bitte geben Sie im ersten Schritt das Datum der ursprünglichen Lieferung an. <Button type="button" variant="link" className="h-auto whitespace-normal p-0" onClick={() => setStep(0)}>Zum Lieferdatum</Button></p>}
            {!expert && <p className="mt-2 text-xs text-muted-foreground">Besondere Steuerregeln für EU-Geschäfte finden Sie in der Ansicht „Experte“.</p>}
          </fieldset>
          {(draft.taxMode === "standard19" || draft.taxMode === "reduced7") && <fieldset className="rounded-lg border border-border p-4">
            <legend className="px-1 text-sm font-semibold text-foreground">Steuersatz je Position</legend>
            <div className="grid gap-4 md:grid-cols-2">
              {draft.lines.map((line, index) => <SelectField key={line.id} label={`Position ${index + 1}: ${line.description || "ohne Bezeichnung"}`} value={String(line.taxRate ?? (draft.taxMode === "reduced7" ? 7 : 19))} onChange={(rate) => updateLine(index, { taxRate: Number(rate) === 7 ? 7 : 19 })} options={[["19", "19 %"], ["7", "7 %"]]} />)}
            </div>
          </fieldset>}
          <div>
            <Label htmlFor="invoice-note">{draft.documentType === "381" ? "Hinweis zur Rechnungskorrektur (optional)" : "Rechnungshinweis (optional)"}</Label>
            <Textarea id="invoice-note" value={draft.note} onChange={(event) => updateDraft({ note: event.target.value })} className="mt-1.5 min-h-24" placeholder="Zum Beispiel Lieferzeitraum oder vereinbarte Zusatzinformationen" />
          </div>
          <div className="rounded-md bg-muted p-4 text-sm">
            <div className="flex justify-between"><span className="text-muted-foreground">Netto gesamt</span><span>{fmtMoney(totals.lineTotal, "EUR")}</span></div>
            {totals.subtotals.map((subtotal) => <div key={`${subtotal.category}-${subtotal.rate}`} className="mt-2 flex justify-between gap-3"><span className="text-muted-foreground">Umsatzsteuer {expert ? subtotal.category : ""}{subtotal.rate ? ` ${subtotal.rate} %` : ""} auf {fmtMoney(subtotal.taxableAmount, "EUR")}</span><span>{fmtMoney(subtotal.taxAmount, "EUR")}</span></div>)}
            <div className="mt-2 flex justify-between border-t border-border pt-2 font-semibold"><span>Gesamtbetrag</span><span>{fmtMoney(totals.payable, "EUR")}</span></div>
          </div>
        </div>}

        {step === 3 && <div className="space-y-5">
          <div className="grid gap-4 md:grid-cols-2">
            <TextField label="IBAN (BT-84)" placeholder="z. B. DE89 3704 0044 0532 0130 00" value={draft.iban} onChange={(iban) => updateDraft({ iban })} hint="Länge, länderspezifischer Aufbau und Prüfziffer werden lokal geprüft." required />
            <TextField label="Verwendungszweck (BT-83)" value={draft.paymentReference} onChange={(paymentReference) => updateDraft({ paymentReference })} hint="Leer lassen, um die Rechnungsnummer zu verwenden." />
          </div>
          <dl className="grid gap-3 rounded-md bg-muted p-4 text-sm md:grid-cols-3">
            <div><dt className="text-xs text-muted-foreground">Zahlungsart</dt><dd className="mt-1 font-medium">{expert ? "SEPA-Überweisung (58)" : "Überweisung"}</dd></div>
            {draft.documentType === "380" && <div><dt className="text-xs text-muted-foreground">Fällig am</dt><dd className="mt-1 font-medium">{draft.dueDate || "—"}</dd></div>}
            <div><dt className="text-xs text-muted-foreground">Betrag</dt><dd className="mt-1 font-medium">{fmtMoney(totals.payable, "EUR")}</dd></div>
          </dl>
          {draft.format === "zugferd" && <BrandingFields draft={draft} payable={totals.payable} onChange={updateDraft} />}
        </div>}

        {step === 4 && <div>
          {amountIssues.length > 0 && <div role="alert" className="mb-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive"><p>Bitte korrigieren Sie die Zahlen in Schritt 2. Prüfung und Download sind bis dahin gesperrt.</p><Button type="button" variant="link" className="h-auto p-0 text-destructive" onClick={() => setStep(1)}>Zu den Positionen</Button></div>}
          {girocode && !girocode.ok && <div role="status" className="mb-4 rounded-md bg-warning p-3 text-sm text-warning-foreground"><strong>PDF ohne GiroCode</strong><p className="mt-1">{girocode.reason} Die Rechnungsdatei kann trotzdem erstellt werden.</p><Button type="button" variant="link" className="h-auto p-0" onClick={() => setStep(3)}>Zahlungsangaben prüfen</Button></div>}
          <p className="mb-3 text-xs leading-relaxed text-muted-foreground">Vor dem Versand bitte selbst prüfen: ob die gewählte Steuerbehandlung zutrifft{expert ? " (Reverse Charge und EU-Lieferungen haben weitere Voraussetzungen)" : ""} und ob das Konto Ihnen gehört – beides prüft die automatische Prüfung nicht.</p>
          <div className="grid gap-3 rounded-md bg-muted p-4 text-sm md:grid-cols-3">
            <div><span className="block text-xs text-muted-foreground">{draft.documentType === "381" ? "Rechnungskorrektur" : "Rechnung"}</span><strong>{draft.invoiceNumber || "—"}</strong></div>
            <div><span className="block text-xs text-muted-foreground">Empfänger</span><strong>{draft.buyer.name || "—"}</strong></div>
            <div><span className="block text-xs text-muted-foreground">Zahlbetrag</span><strong>{fmtMoney(totals.payable, "EUR")}</strong></div>
          </div>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">Starten Sie die Prüfung Ihrer Rechnung. Wenn Sie danach noch etwas ändern, prüfen Sie bitte erneut, bevor Sie herunterladen.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" onClick={() => void check()} disabled={checking || amountIssues.length > 0}>{checking ? <LoaderCircle className="animate-spin" /> : <ShieldCheck />} {checking ? "Dokument wird geprüft …" : validated ? "Aktuelle XML erneut prüfen" : draft.documentType === "381" ? "Rechnungskorrektur jetzt prüfen" : "Rechnung jetzt prüfen"}</Button>
            <Button type="button" variant="outline" onClick={reset}>Neues Dokument</Button>
          </div>
          <div aria-live="polite">
            {issues.length > 0 && <div role="alert" className="mt-4 rounded-md bg-destructive/10 p-4 text-sm text-destructive"><strong className="flex items-center gap-2"><FileWarning className="h-4 w-4" /> Bitte prüfen Sie diese Angaben</strong><ul className="mt-2 list-disc space-y-1 pl-5">{issues.map((issue) => <li key={issue}>{issue}</li>)}</ul></div>}
            {staleValidation && validated && <div role="status" className="mt-4 rounded-md border border-warning-foreground/20 bg-warning p-4 text-sm text-warning-foreground">
              <strong className="flex items-center gap-2"><FileWarning className="h-4 w-4 shrink-0" /> Geändert – bitte erneut prüfen</strong>
              <p className="mt-1 leading-relaxed">Sie haben nach der letzten Prüfung etwas geändert. Der Download ist gesperrt, bis Sie die aktuelle Fassung erneut geprüft haben.</p>
              {validated.result.status === "completed" && <details className="mt-2 text-xs">
                <summary className="cursor-pointer font-medium">Ergebnis der vorherigen Fassung ansehen</summary>
                <p className="mt-2 rounded bg-card/70 p-2 text-muted-foreground">{!validated.result.accepted ? `${validated.result.findings.filter((finding) => finding.severity === "error").length} Fehler` : validatedWarnings ? `Bestanden mit ${validatedWarnings} Hinweis${validatedWarnings === 1 ? "" : "en"}` : "Bestanden ohne Fehler"} – gilt nicht für Ihre aktuellen Angaben.</p>
              </details>}
            </div>}
            {!staleValidation && validated?.result.status === "completed" && <div className="mt-4">
              <p className={cn("flex items-center gap-2 rounded-md p-3 text-sm font-medium", !validated.result.accepted ? "bg-destructive/10 text-destructive" : validatedWarnings ? "bg-warning text-warning-foreground" : "bg-primary/10 text-primary")}>
                {validated.result.accepted && !validatedWarnings ? <CheckCircle2 className="h-5 w-5" /> : <FileWarning className="h-5 w-5" />}
                {!validated.result.accepted ? `${validated.result.findings.filter((finding) => finding.severity === "error").length} Fehler – Download gesperrt` : validatedWarnings ? "Prüfung bestanden – mit Hinweisen." : "Technische Prüfung ohne Fehlerbefunde."}
              </p>
              {validated.result.findings.filter((finding) => finding.severity !== "info").map((finding, index) => <details key={`${finding.ruleId}-${index}`} className="mt-3 rounded-md border border-border p-3 text-xs"><summary className="cursor-pointer font-medium text-foreground">{finding.severity === "error" ? "Fehlerdetails anzeigen" : "Hinweis anzeigen"}</summary><p className="mt-2 font-mono text-muted-foreground">{finding.ruleId}</p><p className="mt-2 leading-relaxed text-muted-foreground">{finding.message}</p>{finding.location && <p className="mt-2 break-all font-mono text-muted-foreground">{finding.location}</p>}</details>)}
            </div>}
          </div>
          <Button type="button" className="mt-5 h-auto min-h-10 w-full whitespace-normal px-4 py-2.5 text-center leading-snug sm:w-auto" disabled={!canDownload} onClick={() => void download()}><Download /> Geprüfte {draft.documentType === "381" ? "Rechnungskorrektur" : draft.format === "peppol" ? "Peppol-Rechnung" : draft.format === "zugferd" ? "Rechnung" : "XRechnung"} als {draft.format === "zugferd" ? "PDF" : "XML"} herunterladen</Button>
          {downloadedOnce && <div role="status" className="mt-5 rounded-lg border border-primary/30 bg-primary/5 p-4 text-sm">
            <p className="flex items-center gap-2 font-medium text-foreground"><CheckCircle2 className="h-4 w-4 shrink-0 text-primary" /> Datei heruntergeladen</p>
            <p className="mt-2 break-all text-xs text-foreground"><strong>Dateiname:</strong> {lastFileName}</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Bitte prüfen Sie den Download-Ordner Ihres Browsers und bewahren Sie die Datei mit den zugehörigen Unterlagen auf.</p>
            {journalState.kind === "saving" && <p className="mt-3 text-xs text-muted-foreground">Wird im lokalen Monatsjournal gespeichert …</p>}
            {journalState.kind === "saved" && <p className="mt-3 rounded-md bg-primary/10 p-3 text-xs text-primary">✓ Im lokalen Monatsjournal ({journalState.month}) erfasst. <Link to="/de/journal" className="font-medium underline underline-offset-2">Zu Ihren Monatsbelegen</Link></p>}
            {journalState.kind === "error" && <p className="mt-3 rounded-md bg-warning p-3 text-xs text-warning-foreground">Die Datei wurde heruntergeladen, aber nicht im lokalen Journal gespeichert. Prüfen Sie den verfügbaren Browserspeicher.</p>}
            {journalState.kind === "off" && <p className="mt-3 rounded-md bg-card p-3 text-xs text-muted-foreground">Tipp: Aktivieren Sie das freiwillige lokale Journal, um Monatsbelege später mit einem Klick als ZIP zu bündeln. <Link to="/de/journal" className="text-primary underline underline-offset-2">So funktioniert es</Link></p>}
            <p className="mt-4 text-muted-foreground">Beim nächsten Mal schneller: Ihre Firmendaten können Sie auf diesem Gerät merken lassen – sie bleiben in Ihrem Browser und werden nicht an uns gesendet.</p>
            <div className="mt-3 flex flex-wrap gap-3"><Button type="button" variant="outline" size="sm" onClick={() => { setStepBlock([]); setStep(0); window.setTimeout(() => { const target = document.getElementById("vorlagen"); target?.scrollIntoView({ behavior: "smooth", block: "start" }); target?.focus({ preventScroll: true }); }, 60); }}>Firmendaten für das nächste Mal speichern</Button><Button type="button" variant="ghost" size="sm" onClick={() => { if (draft.format !== "zugferd") updateDraft({ format: "zugferd" }); setStepBlock([]); setStep(3); window.scrollTo({ top: 0, behavior: "smooth" }); }}>{draft.format === "zugferd" ? "Logo oder GiroCode ergänzen (Schritt 4)" : "Als PDF mit Logo und GiroCode erstellen"}</Button></div>
            <FeedbackPrompt className="mt-4 bg-card" context="erstellen_download" category="praise" text="Hat alles geklappt? Sagen Sie es uns – anonym." buttonLabel="Kurzes Feedback" />
            <CoffeeTipCard className="mt-4" />
          </div>}
          {xml && <details className="mt-5 text-xs"><summary className="cursor-pointer text-muted-foreground">Aktuelle Rechnungsdaten (XML) anzeigen</summary><pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap break-all rounded-md bg-muted p-3 font-mono text-foreground">{xml}</pre></details>}
          <details className="mt-4 text-xs"><summary className="cursor-pointer text-muted-foreground">Technische Prüfdetails</summary>{validated && <p className="mt-2 break-all leading-relaxed text-muted-foreground">Digitaler Prüf-Fingerabdruck der Rechnungsdaten (XML SHA-256): {validated.xmlSha256}</p>}<p className="mt-2 leading-relaxed text-muted-foreground">{draft.format === "zugferd" ? "Technisch geprüft mit den FeRD-Regeln für ZUGFeRD/Factur-X, Profil EN 16931 (CII-Schema per WebAssembly, Schematron per SaxonJS), lokal ausgeführt. Die PDF/A-3-orientierte Ausgabe verwendet eingebettete Schriften und ein sRGB-Farbprofil und enthält genau die geprüfte Datei factur-x.xml (per Prüfsumme abgeglichen). Eine unabhängige PDF/A-Konformitätsprüfung (z. B. veraPDF) findet beim Download nicht statt." : draft.format === "peppol" ? "Technische Prüfung mit OpenPeppol-Regeln 3.0.22 (UBL-Schema, EN 16931, Peppol- und Länderregeln), lokal ausgeführt (XSD per WebAssembly, Schematron per SaxonJS). Kein Versand über Peppol, keine Prüfung der Empfänger-Registrierung." : "Technisch geprüft mit der KoSIT-Prüfkonfiguration v2026-08-31 (XRechnung 3.0.2), lokal ausgeführt (XSD per WebAssembly, Schematron per SaxonJS)."}</p></details>
          <p className="mt-2 text-xs font-medium leading-relaxed text-foreground">Ihre Datei wird direkt in Ihrem Browser erstellt. Bitte prüfen Sie Leistungen, Steuerangaben und die Wünsche Ihres Kunden vor dem Versand.</p>
        </div>}
      </section>

      {stepBlock.length > 0 && <div role="alert" className="mt-4 rounded-md bg-destructive/10 p-4 text-sm text-destructive"><strong className="flex items-center gap-2"><FileWarning className="h-4 w-4" /> Bitte ergänzen Sie zuerst</strong><ul className="mt-2 list-disc space-y-1 pl-5">{stepBlock.map((issue) => <li key={issue}>{issue}</li>)}</ul><p className="mt-2 text-xs">Sie können oben über die Schrittnummern trotzdem vorausschauen.</p></div>}
      <div className="mt-4 flex justify-between">
        <Button type="button" variant="outline" disabled={step === 0} onClick={() => { setStepBlock([]); setStep(step - 1); }}>Zurück</Button>
        <Button type="button" disabled={step === WIZARD_STEPS.length - 1} onClick={() => {
          const blocking = [...draftIssues, ...amountIssues].filter((issue) => stepOfIssue(issue) === step);
          setStepBlock(blocking);
          if (blocking.length === 0) { setStep(step + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }
        }}>Weiter</Button>
      </div>
      <FeedbackPrompt className="mt-6" context={`erstellen_schritt_${step + 1}`} category="generator_issue" text="Etwas unklar in diesem Schritt?" buttonLabel="Feedback zu diesem Schritt" />
    </ExpertContext.Provider>
  );
}

function BrandingFields({ draft, payable, onChange }: { draft: GeneratorDraft; payable: number; onChange: (patch: Partial<Pick<GeneratorDraft, "girocode" | "logo" | "accentColor">>) => void }) {
  const [logoError, setLogoError] = useState("");
  const epc = evaluateGirocode(draft, payable);
  return <div className="mt-4 space-y-4 rounded-md border border-border p-4">
    <h3 className="text-sm font-semibold">Gestaltung des PDFs</h3>
    {draft.documentType === "380" && <label className="flex gap-3 text-sm">
      <input type="checkbox" checked={draft.girocode} onChange={(e) => onChange({ girocode: e.target.checked })} className="mt-1" />
      <span>QR-Code zum Bezahlen (GiroCode) aufs PDF drucken<span className="block text-xs text-muted-foreground">{!draft.girocode ? "Aus." : epc?.ok ? "Ihr Kunde scannt ihn mit der Banking-App – Betrag, IBAN und Verwendungszweck sind schon ausgefüllt." : `Wird nicht gedruckt: ${epc && !epc.ok ? epc.reason : ""}`}</span></span>
    </label>}
    <div className="text-sm">
      <span className="font-medium">Logo (optional)</span>
      <span className="block text-xs text-muted-foreground">PNG oder JPEG, höchstens 2 MB. Erscheint oben rechts. Das Bild bleibt in diesem Browser.</span>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        {draft.logo && <img src={draft.logo} alt="Ihr Logo" className="h-10 max-w-40 rounded border border-border object-contain" />}
        <input type="file" accept="image/png,image/jpeg" aria-label="Logo auswählen" className="text-xs" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; setLogoError(""); try { onChange({ logo: await normalizeLogo(f) }); } catch (err) { setLogoError(err instanceof Error ? err.message : "Bild konnte nicht gelesen werden."); } }} />
        {draft.logo && <Button type="button" variant="outline" size="sm" onClick={() => onChange({ logo: "" })}>Logo entfernen</Button>}
      </div>
      {logoError && <p className="mt-1 text-xs text-destructive">{logoError}</p>}
    </div>
    <label className="flex flex-wrap items-center gap-3 text-sm">
      <span className="font-medium">Akzentfarbe</span>
      <input type="color" value={draft.accentColor || "#1f4e79"} onChange={(e) => onChange({ accentColor: e.target.value })} aria-label="Akzentfarbe" className="h-8 w-12 cursor-pointer rounded border border-border" />
      {draft.accentColor ? <Button type="button" variant="ghost" size="sm" onClick={() => onChange({ accentColor: "" })}>Keine Farbe</Button> : <span className="text-xs text-muted-foreground">Keine (schwarz-weiß)</span>}
    </label>
    <p className="text-xs text-muted-foreground">Sehr helle Farben werden nicht gedruckt, damit alles lesbar bleibt.</p>
  </div>;
}
