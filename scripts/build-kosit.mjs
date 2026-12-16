import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdir, readFile, rm, writeFile, copyFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { XMLParser } from "fast-xml-parser";

const VERSION = "v2026-08-31";
const KOSIT_URL = `https://github.com/itplr-kosit/validator-configuration-xrechnung/releases/download/${VERSION}/xrechnung-3.0.2-validator-configuration-2026-08-31.zip`;
const KOSIT_SHA256 = "2530cd107c414511c5d0462ec10f886910395abfca820db82e83d70bf01221a8";
const SAXON_URL = "https://www.saxonica.com/SaxonJS2.rt.js";
const SAXON_SHA256 = "0f4e5baee8187e173512204e018ad4c410e16657f931541f5ec53262e73c5933";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "public", "kosit", VERSION);
const TMP = path.join(ROOT, ".tmp-kosit-build");

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const fetchChecked = async (url, expected) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const actual = sha256(bytes);
  if (actual !== expected) throw new Error(`SHA-256 mismatch for ${url}: ${actual}`);
  return bytes;
};

await rm(TMP, { recursive: true, force: true });
await mkdir(TMP, { recursive: true });
const zipBytes = await fetchChecked(KOSIT_URL, KOSIT_SHA256);
const zipPath = path.join(TMP, "rules.zip");
await writeFile(zipPath, zipBytes);
const { default: AdmZip } = await import("adm-zip").catch(() => ({ default: null }));
if (AdmZip) new AdmZip(zipPath).extractAllTo(path.join(TMP, "official"), true);
else execFileSync("python3", ["-c", "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])", zipPath, path.join(TMP, "official")]);

const official = path.join(TMP, "official");
await rm(OUT, { recursive: true, force: true });
await mkdir(path.join(OUT, "rules"), { recursive: true });
await mkdir(path.join(OUT, "engine"), { recursive: true });

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_" });
const scenariosXml = parser.parse(await readFile(path.join(official, "scenarios.xml"), "utf8"));
const scenarioRows = scenariosXml.scenarios.scenario;
const array = (value) => (Array.isArray(value) ? value : value ? [value] : []);
const resourceLocations = (row, element) => array(row[element]).flatMap((entry) => array(entry.resource).map((resource) => resource.location));

const scenarios = scenarioRows.map((row, index) => {
  const match = String(row.match);
  const rootLocal = match.includes("/creditnote:CreditNote") ? "CreditNote" : match.includes("/rsm:CrossIndustryInvoice") ? "CrossIndustryInvoice" : "Invoice";
  const rootPrefix = rootLocal === "CreditNote" ? "creditnote" : rootLocal === "CrossIndustryInvoice" ? "rsm" : "invoice";
  const namespace = array(row.namespace).find((entry) => entry["@_prefix"] === rootPrefix)?.["#text"];
  const customizationId = match.match(/= '([^']+)'/)?.[1];
  if (!namespace || !customizationId) throw new Error(`Cannot parse scenario ${row.name}`);
  return {
    id: `scenario-${index + 1}`,
    name: row.name,
    rootNamespace: namespace,
    rootLocal,
    customizationId,
    schema: resourceLocations(row, "validateWithXmlSchema")[0],
    schematron: resourceLocations(row, "validateWithSchematron").map((source) => ({
      stage: source.includes("EN16931") ? "en16931" : "xrechnung",
      url: `rules/${path.basename(source, ".xsl")}.sef.json`,
    })),
    customLevels: Object.fromEntries(array(row.createReport?.customLevel).map((entry) => [entry["#text"], entry["@_level"]])),
  };
});

const stylesheets = [...new Set(scenarios.flatMap((scenario) => scenario.schematron.map((rule) => rule.url)))];
for (const url of stylesheets) {
  const base = path.basename(url, ".sef.json");
  const candidates = [
    `resources/ubl/2.1/xsl/${base}.xsl`,
    `resources/cii/16b/xsl/${base}.xsl`,
    `resources/xrechnung/3.0.2/xsl/${base}.xsl`,
  ];
  const found = candidates.find((candidate) => {
    try { execFileSync("test", ["-f", path.join(official, candidate)]); return true; } catch { return false; }
  });
  if (!found) throw new Error(`Missing stylesheet ${base}`);
  const output = path.join(OUT, url);
  execFileSync(process.execPath, [path.join(ROOT, "node_modules", "xslt3", "xslt3.js"), `-xsl:${path.join(official, found)}`, `-export:${output}`, "-nogo"], { stdio: "inherit" });
  await writeFile(output, JSON.stringify(JSON.parse(await readFile(output, "utf8"))));
}

const ublSchemas = [
  "resources/ubl/2.1/xsd/maindoc/UBL-Invoice-2.1.xsd",
  "resources/ubl/2.1/xsd/maindoc/UBL-CreditNote-2.1.xsd",
];
const ciiSchemas = ["resources/cii/16b/xsd/CrossIndustryInvoice_100pD16B.xsd"];
const { readdir } = await import("node:fs/promises");
for (const name of await readdir(path.join(official, "resources/ubl/2.1/xsd/common"))) {
  if (name.endsWith(".xsd")) ublSchemas.push(`resources/ubl/2.1/xsd/common/${name}`);
}
for (const name of await readdir(path.join(official, "resources/cii/16b/xsd"))) {
  if (name.endsWith(".xsd") && !ciiSchemas.includes(`resources/cii/16b/xsd/${name}`)) ciiSchemas.push(`resources/cii/16b/xsd/${name}`);
}
for (const relative of [...ublSchemas, ...ciiSchemas]) {
  const target = path.join(OUT, relative);
  await mkdir(path.dirname(target), { recursive: true });
  await copyFile(path.join(official, relative), target);
}

await writeFile(path.join(OUT, "engine", "SaxonJS2.rt.js"), await fetchChecked(SAXON_URL, SAXON_SHA256));
await copyFile(path.join(ROOT, "node_modules", "saxon-js", "LICENSE.txt"), path.join(OUT, "engine", "LICENSE-SaxonJS.txt"));
const licenseResponse = await fetch(`https://raw.githubusercontent.com/itplr-kosit/validator-configuration-xrechnung/${VERSION}/LICENSE`);
if (licenseResponse.ok) await writeFile(path.join(OUT, "LICENSE-KoSIT.txt"), await licenseResponse.text());

const files = {};
const collect = async (directory) => {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) await collect(absolute);
    else if (entry.name.endsWith(".xsd") || entry.name.endsWith(".sef.json") || entry.name === "SaxonJS2.rt.js") {
      files[path.relative(OUT, absolute).replaceAll(path.sep, "/")] = sha256(await readFile(absolute));
    }
  }
};
await collect(OUT);
const manifest = {
  version: VERSION,
  specification: "XRechnung 3.0.2 / EN 16931 validation 1.3.16 / XRechnung Schematron 2.6.0",
  sourceUrl: KOSIT_URL,
  sourceSha256: KOSIT_SHA256,
  saxonRuntimeSha256: SAXON_SHA256,
  schemaFiles: { ubl: ublSchemas, cii: ciiSchemas },
  scenarios,
  files,
};
manifest.manifestSha256 = sha256(JSON.stringify(manifest));
await writeFile(path.join(OUT, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
await rm(TMP, { recursive: true, force: true });
console.log(`Prepared ${scenarios.length} scenarios, ${stylesheets.length} Schematron stylesheets and ${Object.keys(files).length} fingerprinted assets in ${OUT}`);
