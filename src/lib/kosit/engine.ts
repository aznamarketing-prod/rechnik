import type { KositFinding, KositResult, KositStage, Severity } from "@/types/invoice";
import { checkIban, normalizeIban } from "@/lib/iban/iban";
import { loadVerifiedManifest, readVerifiedAsset } from "./integrity";
import { KOSIT_MANIFEST_SHA256, PEPPOL_MANIFEST_SHA256, ZUGFERD_MANIFEST_SHA256 } from "./pinned";

export const KOSIT_BASE_PATH = "/kosit/v2026-08-31/";
export const ZUGFERD_BASE_PATH = "/zugferd/2026-11-pinned/";
export const PEPPOL_BASE_PATH = "/peppol/3.0.22/";
const SVRL_NS = "http://purl.oclc.org/dsdl/svrl";
const CBC_NS = "urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2";
const CII_NS = "urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100";
const RAM_NS = "urn:un:unece:uncefact:data:standard:ReusableAggregateBusinessInformationEntity:100";

interface SchemaError {
  message: string;
  loc: null | { lineNumber: number };
}

export interface KositManifest {
  validator?: "kosit" | "zugferd" | "peppol";
  version: string;
  specification: string;
  manifestSha256: string;
  schemaFiles: { ubl: string[]; cii: string[] };
  scenarios: Array<{
    name: string;
    rootNamespace: string;
    rootLocal: string;
    customizationId: string;
    /** Exact UBL ProfileID required by the scenario (allowlist, never substring). */
    profileId?: string;
    schema: string;
    schemaFiles?: string[];
    profileName?: string;
    specification?: string;
    schematron: Array<{ stage: Exclude<KositStage, "schema">; url: string }>;
    customLevels: Record<string, string>;
  }>;
  files: Record<string, string>;
}

export interface KositEngineAdapter {
  readBytes(relativePath: string): Promise<ArrayBuffer>;
  readText(relativePath: string): Promise<string>;
  validateSchema(input: {
    xml: string;
    schema: { fileName: string; contents: string };
    preload: Array<{ fileName: string; contents: string }>;
  }): Promise<{ valid: boolean; errors: ReadonlyArray<SchemaError> }>;
  transform(stylesheetInternal: unknown, sourceText: string): Promise<string>;
}

export type KositProgress = "loading" | KositStage;

const cleanText = (value: string | null | undefined) => (value ?? "").replace(/\s+/g, " ").trim();

function parseXml(xml: string): Document {
  if (/<!DOCTYPE/i.test(xml)) throw new Error("DOCTYPE ist aus Sicherheitsgründen nicht erlaubt.");
  const document = new DOMParser().parseFromString(xml, "application/xml");
  if (document.getElementsByTagName("parsererror").length > 0) throw new Error("Das XML ist nicht wohlgeformt.");
  return document;
}

export function selectScenario(manifest: KositManifest, xml: string): KositManifest["scenarios"][number] | null {
  const root = parseXml(xml).documentElement;
  let customizationId = "";
  let profileId = "";
  if (root.localName === "CrossIndustryInvoice" && root.namespaceURI === CII_NS) {
    const contexts = Array.from(root.getElementsByTagNameNS(CII_NS, "ExchangedDocumentContext"));
    customizationId = cleanText(contexts[0]?.getElementsByTagNameNS(RAM_NS, "GuidelineSpecifiedDocumentContextParameter")[0]?.getElementsByTagNameNS(RAM_NS, "ID")[0]?.textContent);
  } else {
    customizationId = cleanText(root.getElementsByTagNameNS(CBC_NS, "CustomizationID")[0]?.textContent);
    profileId = cleanText(root.getElementsByTagNameNS(CBC_NS, "ProfileID")[0]?.textContent);
  }
  return manifest.scenarios.find((scenario) => {
    if (scenario.rootNamespace !== root.namespaceURI || scenario.rootLocal !== root.localName || scenario.customizationId !== customizationId) return false;
    // A claimed Peppol customization identifies the target specification even when ProfileID
    // is absent or wrong. Route it to the official rules so PEPPOL-EN16931-R001 can report it.
    if (manifest.validator === "peppol") return true;
    return !scenario.profileId || scenario.profileId === profileId;
  }) ?? null;
}

function officialSeverity(ruleId: string, flag: string | null, customLevels: Record<string, string>): Severity {
  const level = customLevels[ruleId] ?? flag ?? "error";
  if (level === "warning") return "warning";
  if (level === "information" || level === "info") return "info";
  return "error";
}

export function parseSchematronFindings(svrl: string, stage: Exclude<KositStage, "schema">, customLevels: Record<string, string>): KositFinding[] {
  const document = parseXml(svrl);
  const root = document.documentElement;
  // Fail closed: HTML, truncated or foreign output must never be read as "zero findings".
  if (!root || root.localName !== "schematron-output" || root.namespaceURI !== SVRL_NS) {
    throw new Error(`Ungültige oder fehlende Prüfausgabe (SVRL) in Prüfstufe ${stage}. Die Prüfung wurde abgebrochen.`);
  }
  const assertions = [
    ...Array.from(document.getElementsByTagNameNS(SVRL_NS, "failed-assert")),
    ...Array.from(document.getElementsByTagNameNS(SVRL_NS, "successful-report")),
  ];
  return assertions.map((assertion) => {
    const ruleId = assertion.getAttribute("id") ?? "Regel ohne ID";
    const location = assertion.getAttribute("location");
    return {
      stage,
      ruleId,
      severity: officialSeverity(ruleId, assertion.getAttribute("flag") || (assertion.localName === "successful-report" ? "info" : "error"), customLevels),
      message: cleanText(assertion.getElementsByTagNameNS(SVRL_NS, "text")[0]?.textContent) || "Regelverstoß ohne Meldungstext.",
      ...(location ? { location } : {}),
    };
  });
}

const CAC_NS = "urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2";
export const IBAN_RECONCILED_NOTE = "Rechnik-Gegenprüfung: Eine gesonderte exakte Prüfziffernberechnung (ISO 7064 MOD 97-10) und Länderformatprüfung bestätigt diese IBAN. Die Browser-Ausführung (SaxonJS) kann bei dieser Regel durch Fließkomma-Rundung bei sehr langen Zahlen abweichen.";

/** IBANs declared for SEPA credit transfer (BT-84), UBL and CII. */
function declaredIbans(xml: string): string[] {
  const root = parseXml(xml).documentElement;
  const values = [
    ...Array.from(root.getElementsByTagNameNS(CAC_NS, "PayeeFinancialAccount")).map((account) => Array.from(account.childNodes).find((child): child is Element => child.nodeType === 1 && (child as Element).namespaceURI === CBC_NS && (child as Element).localName === "ID")?.textContent),
    ...Array.from(root.getElementsByTagNameNS(RAM_NS, "PayeePartyCreditorFinancialAccount")).map((account) => account.getElementsByTagNameNS(RAM_NS, "IBANID")[0]?.textContent),
  ];
  return values.map((value) => (value ?? "").trim());
}

/**
 * SaxonJS evaluates xs:integer for long IBAN numbers in IEEE-754 doubles, so the official
 * BR-DE-19 MOD-97 check can misfire on valid IBANs. When every declared IBAN passes an exact
 * MOD-97 check, the finding is kept for transparency but downgraded to "info".
 */
export function reconcileIbanPrecisionFindings(xml: string, findings: KositFinding[]): KositFinding[] {
  if (!findings.some((finding) => finding.ruleId === "BR-DE-19" && finding.severity !== "info")) return findings;
  const ibans = declaredIbans(xml);
  const allExact = ibans.length > 0 && ibans.every((iban) => iban.length > 0 && iban === normalizeIban(iban) && checkIban(iban).valid);
  if (!allExact) return findings;
  return findings.map((finding) => finding.ruleId === "BR-DE-19" ? { ...finding, severity: "info" as const, message: `${finding.message} — ${IBAN_RECONCILED_NOTE}` } : finding);
}

export async function runKositWithAdapter(
  xml: string,
  adapter: KositEngineAdapter,
  onProgress: (progress: KositProgress) => void = () => undefined,
  expectedManifestSha256: string = KOSIT_MANIFEST_SHA256,
): Promise<KositResult> {
  const started = Date.now();
  onProgress("loading");
  const manifest = await loadVerifiedManifest(adapter, expectedManifestSha256);
  const readAsset = (relativePath: string) => readVerifiedAsset(adapter, manifest, relativePath);
  const scenario = selectScenario(manifest, xml);
  const base = {
    validator: manifest.validator ?? "kosit",
    configurationVersion: manifest.version,
    specification: scenario?.specification ?? manifest.specification,
    ...(scenario?.profileName ? { profileName: scenario.profileName } : {}),
    checkedAt: new Date().toISOString(),
    manifestSha256: manifest.manifestSha256,
  };
  if (!scenario) {
    return { ...base, status: "no_scenario", accepted: null, durationMs: Date.now() - started, findings: [] };
  }

  const findings: KositFinding[] = [];
  onProgress("schema");
  const schemaPaths = scenario.schemaFiles ?? (scenario.rootNamespace === CII_NS ? manifest.schemaFiles.cii : manifest.schemaFiles.ubl);
  const schemaContents = await Promise.all(schemaPaths.map(async (fileName) => ({ fileName, contents: await readAsset(fileName) })));
  const schema = schemaContents.find((file) => file.fileName === scenario.schema);
  if (!schema) throw new Error(`Schema ${scenario.schema} fehlt im lokalen KoSIT-Paket.`);
  const schemaResult = await adapter.validateSchema({ xml, schema, preload: schemaContents.filter((file) => file.fileName !== scenario.schema) });
  findings.push(...schemaResult.errors.map((error) => ({
    stage: "schema" as const,
    ruleId: "XSD",
    severity: "error" as const,
    message: error.message,
    ...(error.loc ? { location: `Zeile ${error.loc.lineNumber}` } : {}),
  })));
  if (!schemaResult.valid && schemaResult.errors.length === 0) findings.push({ stage: "schema", ruleId: "XSD", severity: "error", message: "Die XML-Struktur entspricht nicht dem Schema." });

  for (const rule of scenario.schematron) {
    onProgress(rule.stage);
    const stylesheetInternal = JSON.parse(await readAsset(rule.url)) as unknown;
    const svrl = await adapter.transform(stylesheetInternal, xml);
    findings.push(...parseSchematronFindings(svrl, rule.stage, scenario.customLevels));
  }
  const reconciled = reconcileIbanPrecisionFindings(xml, findings);

  return {
    ...base,
    status: "completed",
    accepted: !reconciled.some((finding) => finding.severity === "error"),
    scenarioName: scenario.name,
    performedStages: ["schema", ...scenario.schematron.map((rule) => rule.stage)],
    durationMs: Date.now() - started,
    fileFingerprints: Object.fromEntries([...schemaPaths, ...scenario.schematron.map((rule) => rule.url)].map((file) => [file, manifest.files[file] ?? "nicht verfügbar"])),
    findings: reconciled,
  };
}

/** Exact namespace/profile matches only: unknown extensions never fall back to EN16931. */
export async function runOfficialWithAdapters(xml: string, adapters: { kosit: KositEngineAdapter; zugferd: KositEngineAdapter; peppol?: KositEngineAdapter }, onProgress: (progress: KositProgress) => void = () => undefined): Promise<KositResult> {
  parseXml(xml);
  // KoSIT also contains a generic CII EN16931 scenario. Prefer FeRD's
  // profile-specific artifacts when an exact Factur-X profile matches.
  const zugferd = await runKositWithAdapter(xml, adapters.zugferd, onProgress, ZUGFERD_MANIFEST_SHA256);
  if (zugferd.status !== "no_scenario") return zugferd;
  const kosit = await runKositWithAdapter(xml, adapters.kosit, onProgress, KOSIT_MANIFEST_SHA256);
  if (kosit.status !== "no_scenario" || !adapters.peppol) return kosit;
  // Peppol BIS Billing 3.0: exact root + CustomizationID allowlist. ProfileID conformance
  // is evaluated by the official Peppol rules rather than hidden behind "no scenario".
  return runKositWithAdapter(xml, adapters.peppol, onProgress, PEPPOL_MANIFEST_SHA256);
}
