import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DOMParser as XmlDomParser } from "@xmldom/xmldom";
import SaxonJS from "saxon-js";
import { memoryPages, validateXML } from "xmllint-wasm";
import { runOfficialWithAdapters, type KositEngineAdapter, type KositManifest } from "../src/lib/kosit/engine";
import { KOSIT_MANIFEST_SHA256, PEPPOL_MANIFEST_SHA256, ZUGFERD_MANIFEST_SHA256 } from "../src/lib/kosit/pinned";
import type { KositResult } from "../src/types/invoice";

// Node/Bun evidence runs need the same namespace-aware DOM API as the browser worker.
Object.assign(globalThis, { DOMParser: XmlDomParser });

const RELEASE = "v3.4.0";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const browserEvidenceDir = process.env["BROWSER_EVIDENCE_DIR"] ?? "/tmp/browser/release-check";
const advancedBrowserEvidenceDir = process.env["ADVANCED_BROWSER_EVIDENCE_DIR"] ?? "/tmp/browser/advanced-generator";
const outputDir = process.env["EVIDENCE_OUTPUT_DIR"] ?? path.join(root, "release-evidence", RELEASE);
const xrechnungId = "urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0";

function adapterFor(base: string): KositEngineAdapter {
  const readBytes = async (relative: string): Promise<ArrayBuffer> => {
    if (relative === "extended/rules.sef.json") {
      const pointer = JSON.parse(await readFile(path.join(base, `${relative}.asset.json`), "utf8")) as { url: string };
      const response = await fetch(new URL(pointer.url, "http://localhost:8080"));
      if (!response.ok) throw new Error("Public EXTENDED rule asset unavailable; start the local preview on port 8080.");
      return response.arrayBuffer();
    }
    const bytes = await readFile(path.join(base, relative));
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  };
  return {
    readBytes,
    readText: async (relative) => new TextDecoder("utf-8", { fatal: true }).decode(await readBytes(relative)),
    validateSchema: ({ xml, schema, preload }) => validateXML({
      xml: { fileName: "invoice.xml", contents: xml }, schema, preload, maxMemoryPages: memoryPages.GiB,
    }),
    transform: async (stylesheetInternal, sourceText) => (
      await SaxonJS.transform({ stylesheetInternal, sourceText, destination: "serialized" }, "async")
    ).principalResult,
  };
}

const adapters = {
  kosit: adapterFor(path.join(root, "public/kosit/v2026-08-31")),
  zugferd: adapterFor(path.join(root, "public/zugferd/2026-11-pinned")),
  peppol: adapterFor(path.join(root, "public/peppol/3.0.22")),
};

// TextDecoder, used by browser ingestion, removes a leading UTF-8 BOM; mirror that contract here.
const readFixture = async (relative: string) => (await readFile(path.join(root, "src/lib", relative), "utf8")).replace(/^\uFEFF/, "");
const xrechnung = async () => (await readFixture("kosit/fixtures/ubl001.xml")).replaceAll("@xrechnung.spec.id@", xrechnungId);
const zugferd = (profile: string) => readFixture(`zugferd/fixtures/${profile}.xml`);
const peppol = (name: string) => readFixture(`peppol/fixtures/${name}.xml`);

function xrechnungCreditNote(xml: string): string {
  return xml.replace("<Invoice\n", "<CreditNote\n").replace("</Invoice>", "</CreditNote>")
    .replace('xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"', 'xmlns="urn:oasis:names:specification:ubl:schema:xsd:CreditNote-2"')
    .replace(/\n\s*<cbc:DueDate>[^<]+<\/cbc:DueDate>/, "")
    .replace("<cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>", "<cbc:CreditNoteTypeCode>381</cbc:CreditNoteTypeCode>")
    .replaceAll("<cac:InvoiceLine>", "<cac:CreditNoteLine>").replaceAll("</cac:InvoiceLine>", "</cac:CreditNoteLine>")
    .replaceAll("<cbc:InvoicedQuantity", "<cbc:CreditedQuantity").replaceAll("</cbc:InvoicedQuantity>", "</cbc:CreditedQuantity>");
}

function correctedCii(xml: string): string {
  return xml.replace("<ram:ApplicableHeaderTradeAgreement>\n      <ram:SellerTradeParty>", "<ram:ApplicableHeaderTradeAgreement>\n      <ram:BuyerReference>04011000-12345-67</ram:BuyerReference>\n      <ram:SellerTradeParty>")
    .replace("</ram:SpecifiedLegalOrganization>\n        <ram:PostalTradeAddress>", "</ram:SpecifiedLegalOrganization>\n        <ram:DefinedTradeContact><ram:PersonName>Max Mustermann</ram:PersonName><ram:TelephoneUniversalCommunication><ram:CompleteNumber>+49 30 123456</ram:CompleteNumber></ram:TelephoneUniversalCommunication><ram:EmailURIUniversalCommunication><ram:URIID>max@example.com</ram:URIID></ram:EmailURIUniversalCommunication></ram:DefinedTradeContact>\n        <ram:PostalTradeAddress>")
    .replace("<ram:BasisAmount>46.57</ram:BasisAmount>", "<ram:BasisAmount>46.37</ram:BasisAmount>");
}

interface Expectation {
  status: "completed" | "no_scenario";
  accepted: boolean | null;
  validator?: "kosit" | "zugferd" | "peppol";
  requiredRules?: string[];
  noSchemaErrors?: boolean;
}
interface FixtureCase { id: string; xml: string; expected: Expectation }

async function fixtureCases(): Promise<FixtureCase[]> {
  const ubl = await xrechnung();
  const peppolBase = await peppol("base-example");
  const cases: FixtureCase[] = [
    { id: "kosit-ubl-invoice", xml: ubl, expected: { status: "completed", accepted: true, validator: "kosit" } },
    { id: "kosit-ubl-credit-note", xml: xrechnungCreditNote(ubl), expected: { status: "completed", accepted: true, validator: "kosit" } },
    { id: "kosit-cii-invoice", xml: correctedCii((await readFixture("kosit/fixtures/cii001.xml")).replaceAll("@xrechnung.spec.id@", xrechnungId)), expected: { status: "completed", accepted: true, validator: "kosit" } },
    { id: "kosit-br-co-16", xml: ubl.replace(/(<cbc:PayableAmount[^>]*>)([-\d.]+)(<\/cbc:PayableAmount>)/, (_, start: string, amount: string, end: string) => `${start}${(Number(amount) + 1).toFixed(2)}${end}`), expected: { status: "completed", accepted: false, validator: "kosit", requiredRules: ["BR-CO-16"] } },
    { id: "kosit-xsd-missing-number", xml: ubl.replace(/\n\s*<cbc:ID>[^<]+<\/cbc:ID>/, ""), expected: { status: "completed", accepted: false, validator: "kosit", requiredRules: ["XSD"] } },
  ];
  for (const profile of ["minimum", "basicwl", "basic", "en16931", "extended"]) {
    cases.push({ id: `zugferd-${profile}`, xml: await zugferd(profile), expected: { status: "completed", accepted: true, validator: "zugferd" } });
  }
  cases.push(
    { id: "zugferd-2.5.2-tax-cardinality", xml: (await zugferd("extended")).replace(/\s*<ram:CategoryCode>S<\/ram:CategoryCode>/, ""), expected: { status: "completed", accepted: false, validator: "zugferd", requiredRules: ["BR-FXEXT-CO-04"], noSchemaErrors: true } },
    { id: "zugferd-2.5.2-item-attribute-rule", xml: (await zugferd("extended")).replace(/\s*<ram:Description>COULEUR<\/ram:Description>/, ""), expected: { status: "completed", accepted: false, validator: "zugferd", requiredRules: ["BR-FXEXT-BR-54-1"] } },
    { id: "peppol-invoice", xml: peppolBase, expected: { status: "completed", accepted: true, validator: "peppol" } },
    { id: "peppol-credit-note", xml: await peppol("base-creditnote-correction"), expected: { status: "completed", accepted: true, validator: "peppol" } },
    { id: "peppol-r003", xml: peppolBase.replace(/<cbc:BuyerReference>[^<]*<\/cbc:BuyerReference>/, "").replace(/<cac:OrderReference>[\s\S]*?<\/cac:OrderReference>/, ""), expected: { status: "completed", accepted: false, validator: "peppol", requiredRules: ["PEPPOL-EN16931-R003"] } },
    { id: "peppol-r007", xml: peppolBase.replace("billing:01:1.0</cbc:ProfileID>", "billing:99:1.0</cbc:ProfileID>"), expected: { status: "completed", accepted: false, validator: "peppol", requiredRules: ["PEPPOL-EN16931-R007"] } },
    { id: "unsupported-lookalike", xml: peppolBase.replace("poacc:billing:3.0</cbc:CustomizationID>", "poacc:billing:3.0:evil</cbc:CustomizationID>"), expected: { status: "no_scenario", accepted: null } },
  );
  return cases;
}

function evaluate(result: KositResult, expected: Expectation): boolean {
  const ids = new Set(result.findings.map((finding) => finding.ruleId));
  return result.status === expected.status && result.accepted === expected.accepted
    && (!expected.validator || result.validator === expected.validator)
    && (expected.requiredRules ?? []).every((id) => ids.has(id))
    && (!expected.noSchemaErrors || !result.findings.some((finding) => finding.stage === "schema"));
}

async function readJsonIfPresent(file: string): Promise<unknown> {
  try { return JSON.parse(await readFile(file, "utf8")); } catch { return null; }
}

async function sourceFingerprint(): Promise<{ sha256: string; fileCount: number }> {
  const output = execFileSync("git", ["ls-files", "-z", "--", "src", "scripts", "package.json", "bun.lock", "public/kosit/v2026-08-31", "public/zugferd/2026-11-pinned", "public/peppol/3.0.22"], { cwd: root, encoding: "utf8" });
  const files = output.split("\0").filter(Boolean).sort();
  const hash = createHash("sha256");
  for (const file of files) { hash.update(file); hash.update("\0"); hash.update(await readFile(path.join(root, file))); hash.update("\0"); }
  return { sha256: hash.digest("hex"), fileCount: files.length };
}

async function artefact(relative: string, pinnedSha256: string) {
  const manifest = JSON.parse(await readFile(path.join(root, relative, "manifest.json"), "utf8")) as KositManifest;
  if (manifest.manifestSha256 !== pinnedSha256) throw new Error(`Pinned manifest mismatch: ${relative}`);
  return {
    path: relative, version: manifest.version, specification: manifest.specification,
    manifestSha256: manifest.manifestSha256, fileCount: Object.keys(manifest.files).length,
    sourceUrl: (manifest as KositManifest & { sourceUrl?: unknown }).sourceUrl ?? null,
    publisherCommit: (manifest as KositManifest & { publisherCommit?: unknown }).publisherCommit ?? null,
    mirrorCommit: (manifest as KositManifest & { mirrorCommit?: unknown }).mirrorCommit ?? null,
  };
}

function markdown(evidence: any): string {
  const rows = evidence.fixtures.map((fixture: any) => `| ${fixture.id} | ${fixture.passed ? "PASS" : "FAIL"} | ${fixture.result.validator ?? "—"} | ${fixture.result.status} | ${String(fixture.result.accepted)} | ${fixture.result.findings.map((finding: any) => finding.ruleId).join(", ") || "—"} |`).join("\n");
  const limitations = evidence.knownLimitations.map((item: string) => `- ${item}`).join("\n");
  const categories = evidence.acceptanceFailureCategories.map((item: any) => `| ${item.category} | ${item.nonPassingSemantics} | ${item.evidence} |`).join("\n");
  return `# Rechnik ${RELEASE} — Release evidence\n\nGenerated: ${evidence.generatedAt}\n\nApplication commit: \`${evidence.application.commit}\`  \nSource fingerprint: \`${evidence.application.sourceFingerprint.sha256}\` (${evidence.application.sourceFingerprint.fileCount} files)  \nSource paths clean at generation: **${evidence.application.sourcePathsClean ? "yes" : "no"}**\n\nThis report records the local implementation's observed behavior. It is not a certification and does not claim Java KoSIT reference-validator parity.\n\n## Fixture matrix\n\n| Fixture | Contract | Engine | Status | Accepted | Findings |\n|---|---|---|---|---|---|\n${rows}\n\n## Acceptance failure categories\n\n| Category | Non-passing semantics | Evidence |\n|---|---|---|\n${categories}\n\n## Browser evidence\n\n\`\`\`json\n${JSON.stringify(evidence.browserEvidence, null, 2)}\n\`\`\`\n\nProduction-build network test: **not run**. The supplied browser summaries concern the localhost development preview and its simulated cache route.\n\n## Reference comparison\n\n**Not run.** No Java KoSIT reference-validator outputs are included; target, rule-ID and acceptance parity with that pipeline remains unverified.\n\n## Known limitations\n\n${limitations}\n\n## Reproduce\n\n1. Run \`bunx vitest run --reporter=json --outputFile=/tmp/browser/release-check/vitest-summary.json\`.\n2. Run \`python3 tests/e2e/privacy_egress.py\`, \`python3 tests/e2e/generator_flow.py\` and \`python3 tests/e2e/generator_advanced_flow.py\` with the preview on port 8080.\n3. Run \`bun scripts/generate-release-evidence.ts\`.\n`;
}

const started = Date.now();
const fixtureResults = [];
for (const fixture of await fixtureCases()) {
  const result = await runOfficialWithAdapters(fixture.xml, adapters);
  fixtureResults.push({
    id: fixture.id, expected: fixture.expected, passed: evaluate(result, fixture.expected),
    result: {
      validator: result.validator ?? "kosit", status: result.status, accepted: result.accepted,
      scenarioName: result.scenarioName ?? null, specification: result.specification,
      configurationVersion: result.configurationVersion, manifestSha256: result.manifestSha256,
      performedStages: result.performedStages ?? [], durationMs: result.durationMs,
      findings: result.findings.map(({ stage, ruleId, severity }) => ({ stage, ruleId, severity })),
      fileFingerprints: result.fileFingerprints ?? {},
    },
  });
  const latest = fixtureResults.at(-1);
  console.log(`${latest?.passed ? "PASS" : "FAIL"} ${fixture.id}`);
  if (!latest?.passed) console.log(JSON.stringify(latest?.result, null, 2));
}

const [unitSummary, viewerSummary, generatorSummary, advancedGeneratorSummary] = await Promise.all([
  readJsonIfPresent(path.join(browserEvidenceDir, "vitest-summary.json")),
  readJsonIfPresent(path.join(browserEvidenceDir, "viewer-summary.json")),
  readJsonIfPresent(path.join(browserEvidenceDir, "generator-summary.json")),
  readJsonIfPresent(path.join(advancedBrowserEvidenceDir, "summary.json")),
]);
const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
const sourcePathsClean = execFileSync("git", ["status", "--porcelain", "--", "src", "scripts", "package.json", "bun.lock", "public/kosit/v2026-08-31", "public/zugferd/2026-11-pinned", "public/peppol/3.0.22"], { cwd: root, encoding: "utf8" }).trim() === "";
const evidence = {
  schemaVersion: 1,
  release: RELEASE,
  generatedAt: new Date().toISOString(),
  application: {
    commit, sourcePathsClean, sourceFingerprint: await sourceFingerprint(),
    runtime: { bun: process.versions["bun"] ?? null, node: process.version, platform: process.platform },
    compiler: "SchXslt 1.10.1 + SaxonJS xslt3 2.7", execution: "SaxonJS + xmllint-wasm in browser workers",
  },
  artefacts: await Promise.all([
    artefact("public/kosit/v2026-08-31", KOSIT_MANIFEST_SHA256),
    artefact("public/zugferd/2026-11-pinned", ZUGFERD_MANIFEST_SHA256),
    artefact("public/peppol/3.0.22", PEPPOL_MANIFEST_SHA256),
  ]),
  fixtures: fixtureResults,
  fixtureContractPassed: fixtureResults.every((fixture) => fixture.passed),
  referenceComparison: { status: "not_run", reason: "No Java KoSIT reference-validator output is bundled; parity is not claimed." },
  unitTestSummary: unitSummary ? {
    numTotalTests: (unitSummary as any).numTotalTests ?? null,
    numPassedTests: (unitSummary as any).numPassedTests ?? null,
    numFailedTests: (unitSummary as any).numFailedTests ?? null,
    success: (unitSummary as any).success ?? null,
  } : { status: "not_recorded" },
  browserEvidence: {
    target: "localhost development preview; cached route simulates already loaded public assets",
    browserVersion: (viewerSummary as any)?.browser ?? (generatorSummary as any)?.browser ?? (advancedGeneratorSummary as any)?.browser ?? null,
    viewer: viewerSummary ?? { status: "not_recorded" },
    generator: generatorSummary ?? { status: "not_recorded" },
    advancedGenerator: advancedGeneratorSummary ?? { status: "not_recorded" },
    productionBuildNetworkTest: { status: "not_run" },
  },
  acceptanceFailureCategories: [
    { category: "Document nonconformance", nonPassingSemantics: "completed + accepted=false", evidence: "Negative fixtures in this report" },
    { category: "Unsupported scope", nonPassingSemantics: "no_scenario + accepted=null", evidence: "unsupported-lookalike fixture" },
    { category: "Missing rule resource", nonPassingSemantics: "rejected task; never accepted", evidence: "src/lib/kosit/integrity.test.ts" },
    { category: "Integrity failure", nonPassingSemantics: "rejected task; never accepted", evidence: "src/lib/kosit/asset-integrity.test.ts and engine tests" },
    { category: "Timeout", nonPassingSemantics: "RESOURCE_LIMIT_EXCEEDED; worker terminated", evidence: "src/lib/worker-lifecycle.test.ts" },
    { category: "Resource limit", nonPassingSemantics: "typed ingestion/processing error", evidence: "src/lib/file-ingestion.test.ts and worker lifecycle tests" },
    { category: "Cancelled", nonPassingSemantics: "OPERATION_CANCELLED; late results ignored", evidence: "src/lib/worker-lifecycle.test.ts" },
    { category: "Internal engine error", nonPassingSemantics: "INTERNAL_ENGINE_ERROR; no success result", evidence: "src/lib/worker-lifecycle.test.ts" },
  ],
  knownLimitations: [
    "No Java KoSIT reference-validator comparison was executed.",
    "No production-build network or cache test was executed; browser evidence is from localhost.",
    "No physical-device memory or repeated-processing memory benchmark is asserted.",
    "PDF/A-3 container conformance and PDF/XML visual correspondence are not checked.",
    "Bank-account ownership, tax eligibility and Peppol recipient registration are not checked.",
    "Exports outside the EU (category G), delivery addresses differing from the buyer address, hybrid PDF generation and archiving remain out of scope.",
  ],
  generationDurationMs: 0,
};
evidence.generationDurationMs = Date.now() - started;
if (!evidence.fixtureContractPassed) throw new Error("Fixture evidence contract failed; no evidence files written.");
await mkdir(outputDir, { recursive: true });
await writeFile(path.join(outputDir, "evidence.json"), `${JSON.stringify(evidence, null, 2)}\n`);
await writeFile(path.join(outputDir, "EVIDENCE_REPORT.md"), markdown(evidence));
console.log(`Wrote ${fixtureResults.length} verified fixture outcomes to ${outputDir}`);
