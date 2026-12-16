// Reproducible build of the local Peppol BIS Billing 3.0 rule package.
// Downloads pinned official Schematron sources, checks their SHA-256, compiles
// them with SchXslt + SaxonJS xslt3 and writes a fingerprinted manifest.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RELEASE = '3.0.22';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, `public/peppol/${RELEASE}`);
const kositUbl = path.join(root, 'public/kosit/v2026-08-31');
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const sources = {
  'CEN-EN16931-UBL.sch': '268d4f7a2688676695e6c69cba6fba69a6802604fee12cb544a6b30ff09555a3',
  'PEPPOL-EN16931-UBL.sch': 'f637444fab75a6da7e5004f94a6de8e71383ef5658dafe6c68925103b17ea148',
};
const SCHXSLT = { url: 'https://repo1.maven.org/maven2/name/dmaus/schxslt/schxslt/1.10.1/schxslt-1.10.1.jar', sha256: '4f4f21edab7b37f96ad59ae12a344d3510f1092ac46b6d81a4efa0120b73cb58' };
const xslt3 = path.join(root, 'node_modules/xslt3/xslt3.js');
const tmp = await mkdtemp(path.join(tmpdir(), 'peppol-'));
const download = async (url, expected) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed: ${url}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (hash(bytes) !== expected) throw new Error(`Source changed: ${url}`);
  return bytes;
};
try {
  await mkdir(path.join(out, 'rules'), { recursive: true });
  await writeFile(path.join(tmp, 'schxslt.jar'), await download(SCHXSLT.url, SCHXSLT.sha256));
  execFileSync('unzip', ['-qo', path.join(tmp, 'schxslt.jar'), '-d', path.join(tmp, 'schxslt')]);
  const files = {};
  const sef = {};
  for (const [name, sha] of Object.entries(sources)) {
    const sch = path.join(tmp, name);
    await writeFile(sch, await download(`https://raw.githubusercontent.com/OpenPEPPOL/peppol-bis-invoice-3/${RELEASE}/rules/sch/${name}`, sha));
    const xsl = sch.replace(/\.sch$/, '.xsl');
    execFileSync(process.execPath, [xslt3, `-xsl:${path.join(tmp, 'schxslt/xslt/2.0/pipeline-for-svrl.xsl')}`, `-s:${sch}`, `-o:${xsl}`], { stdio: 'inherit' });
    // SchXslt adds an optional entry point that loads a document by URI; it is never
    // used (the invoice is passed as sourceText), so it is removed to forbid external loads.
    await writeFile(xsl, (await readFile(xsl, 'utf8')).replaceAll('document($schxslt.validate.initial-document-uri)', '()'));
    if (/="[^"]*\b(?:document|doc|unparsed-text)\s*\(/.test(await readFile(xsl, 'utf8'))) throw new Error(`Unexpected external document dependency: ${name}`);
    const exported = path.join(tmp, `${name}.sef.json`);
    execFileSync(process.execPath, [xslt3, `-xsl:${xsl}`, `-export:${exported}`, '-nogo'], { stdio: 'inherit' });
    const relative = `rules/${name.replace(/\.sch$/, '.sef.json')}`;
    const compiled = JSON.stringify(JSON.parse(await readFile(exported, 'utf8')));
    await writeFile(path.join(out, relative), compiled);
    files[relative] = hash(compiled);
    sef[name] = relative;
  }
  const kositManifest = JSON.parse(await readFile(path.join(kositUbl, 'manifest.json'), 'utf8'));
  for (const relative of kositManifest.schemaFiles.ubl) {
    await mkdir(path.dirname(path.join(out, relative)), { recursive: true });
    await copyFile(path.join(kositUbl, relative), path.join(out, relative));
    files[relative] = hash(await readFile(path.join(out, relative), 'utf8'));
  }
  const customizationId = 'urn:cen.eu:en16931:2017#compliant#urn:fdc:peppol.eu:2017:poacc:billing:3.0';
  const profileId = 'urn:fdc:peppol.eu:2017:poacc:billing:01:1.0';
  const schematron = [{ stage: 'en16931', url: sef['CEN-EN16931-UBL.sch'] }, { stage: 'peppol', url: sef['PEPPOL-EN16931-UBL.sch'] }];
  const scenarios = [['Invoice', 'UBL-Invoice-2.1.xsd'], ['CreditNote', 'UBL-CreditNote-2.1.xsd']].map(([local, xsd]) => ({
    name: `Peppol BIS Billing 3.0 (UBL ${local})`, profileName: 'Peppol BIS Billing 3.0', specification: `Peppol BIS Billing 3.0 (${RELEASE})`,
    rootNamespace: `urn:oasis:names:specification:ubl:schema:xsd:${local}-2`, rootLocal: local, customizationId, profileId,
    schema: `resources/ubl/2.1/xsd/maindoc/${xsd}`, schematron, customLevels: {},
  }));
  const manifest = { version: RELEASE, validator: 'peppol', specification: `Peppol BIS Billing 3.0 (${RELEASE}): UBL 2.1 XSD, CEN EN 16931 rules, Peppol rules incl. country-qualified rules`,
    sourceUrl: `https://github.com/OpenPEPPOL/peppol-bis-invoice-3/tree/${RELEASE}/rules/sch`, sourceSha256: sources, compiler: 'SchXslt 1.10.1 + SaxonJS xslt3',
    schemaFiles: { ubl: kositManifest.schemaFiles.ubl, cii: [] }, scenarios, files };
  manifest.manifestSha256 = hash(JSON.stringify(manifest));
  await writeFile(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
  await writeFile(path.join(out, 'NOTICE.txt'), `Peppol BIS Billing 3.0 validation artefacts, release ${RELEASE}, OpenPeppol AISBL (CEN EN 16931 rules: CEN/TC 434).\nSource: ${manifest.sourceUrl}\nModification: compiled unchanged with SchXslt 1.10.1 and SaxonJS xslt3. UBL 2.1 schemas: OASIS.\nThis checks documents only. Nothing is sent over the Peppol network and recipient registration is not checked.\n`);
  console.log(manifest.manifestSha256);
} finally {
  await rm(tmp, { recursive: true, force: true });
}
