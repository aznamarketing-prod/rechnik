import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLParser } from 'fast-xml-parser';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lock = JSON.parse(await readFile(path.join(root, 'scripts/zugferd-sources.json'), 'utf8'));
const out = path.join(root, 'public/zugferd/2026-11-pinned');
const tmp = await mkdtemp(path.join(tmpdir(), 'zugferd-'));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const profiles = ['minimum', 'basicwl', 'basic', 'en16931', 'extended'];
const names = { minimum: 'MINIMUM', basicwl: 'BASIC WL', basic: 'BASIC', en16931: 'EN 16931', extended: 'EXTENDED' };
const identifiers = {
  minimum: ['urn:factur-x.eu:1p0:minimum', 'urn:zugferd.de:2p0:minimum'],
  basicwl: ['urn:factur-x.eu:1p0:basicwl', 'urn:zugferd.de:2p0:basicwl'],
  basic: ['urn:cen.eu:en16931:2017#compliant#urn:factur-x.eu:1p0:basic', 'urn:cen.eu:en16931:2017#compliant#urn:zugferd.de:2p0:basic'],
  en16931: ['urn:cen.eu:en16931:2017'],
  extended: ['urn:cen.eu:en16931:2017#conformant#urn:factur-x.eu:1p0:extended', 'urn:cen.eu:en16931:2017#conformant#urn:zugferd.de:2p0:extended'],
};
const files = {};
const scenarios = [];
try {
  await mkdir(out, { recursive: true });
  for (const profile of profiles) {
    const entries = lock.files.filter((entry) => entry.profile === profile);
    const sources = await Promise.all(entries.map(async (entry) => {
      const response = await fetch(entry.url);
      if (!response.ok) throw new Error(`Download failed: ${entry.url}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (hash(bytes) !== entry.sha256) throw new Error(`Source changed: ${entry.url}`);
      return { ...entry, text: bytes.toString('utf8') };
    }));
    await mkdir(path.join(out, profile), { recursive: true });
    const schemas = sources.filter((entry) => entry.fileName.endsWith('.xsd'));
    for (const entry of schemas) {
      const relative = `${profile}/${entry.fileName}`;
      await writeFile(path.join(out, relative), entry.text);
      files[relative] = hash(entry.text);
    }
    const stylesheet = sources.find((entry) => /\.xslt?$/.test(entry.fileName));
    const codeDb = sources.find((entry) => entry.fileName.endsWith('codedb.xml'));
    if (!stylesheet || !codeDb) throw new Error(`Missing rules/code list: ${profile}`);
    // Only the resource binding changes; every official XPath rule is preserved.
    // Inline a document node so document() can never access an external URL.
    const database = codeDb.text.replace(/<\?xml[^?]*\?>/, '');
    let xsl = stylesheet.text.replace(/document\('[^']+_codedb\.xml'\)/g, '$embeddedCodeDatabase');
    xsl = xsl.replace(/(<xsl:stylesheet\b[^>]*>)/, `$1<xsl:variable name="embeddedCodeDatabase"><xsl:document>${database}</xsl:document></xsl:variable>`);
    const parsed = new XMLParser({ ignoreAttributes: false }).parse(xsl);
    const checkExpressions = (value) => {
      if (!value || typeof value !== 'object') return;
      for (const [key, child] of Object.entries(value)) {
        if (key.startsWith('@_') && typeof child === 'string' && /\bdocument\s*\(/.test(child)) throw new Error(`Unexpected external document dependency: ${profile}`);
        checkExpressions(child);
      }
    };
    checkExpressions(parsed);
    const source = path.join(tmp, `${profile}.xsl`);
    await writeFile(source, xsl);
    const sef = `${profile}/rules.sef.json`;
    const output = profile === 'extended' ? path.join(tmp, 'extended.sef.json') : path.join(out, sef);
    execFileSync(process.execPath, [path.join(root, 'node_modules/xslt3/xslt3.js'), `-xsl:${source}`, `-export:${output}`, '-nogo'], { stdio: 'inherit' });
    const compiled = JSON.stringify(JSON.parse(await readFile(output, 'utf8')));
    await writeFile(output, compiled);
    if (profile === 'extended') {
      const pointer = execFileSync('lovable-assets', ['create', '--file', output, '--filename', 'zugferd-extended-rules.sef.json', '--content-type', 'application/json'], { encoding: 'utf8' });
      await writeFile(path.join(out, `${sef}.asset.json`), pointer);
    }
    files[sef] = hash(compiled);
    const schema = schemas.find((entry) => /^Factur-X_[A-Z0-9]+\.xsd$/.test(entry.fileName));
    if (!schema) throw new Error(`Missing entry schema: ${profile}`);
    for (const customizationId of identifiers[profile]) {
      scenarios.push({ name: `ZUGFeRD / Factur-X ${names[profile]}`, profileName: names[profile],
        specification: `${['minimum', 'basic'].includes(profile) ? 'ZUGFeRD 2.5 / Factur-X 1.09' : 'ZUGFeRD 2.5.2 / Factur-X 1.09.2'} / ${names[profile]}`,
        rootNamespace: 'urn:un:unece:uncefact:data:standard:CrossIndustryInvoice:100', rootLocal: 'CrossIndustryInvoice', customizationId,
        schema: `${profile}/${schema.fileName}`, schemaFiles: schemas.map((entry) => `${profile}/${entry.fileName}`),
        schematron: [{ stage: 'zugferd', url: sef }], customLevels: {} });
    }
  }
  const manifest = { version: '2026-11-pinned', validator: 'zugferd', specification: 'ZUGFeRD 2.5.x / Factur-X 1.09.x (FeRD / FNFE-MPE profile rules)',
    publisherCommit: lock.publisherCommit, mirrorCommit: lock.mirrorCommit, schemaFiles: { ubl: [], cii: [] }, scenarios, files };
  manifest.manifestSha256 = hash(JSON.stringify(manifest));
  await writeFile(path.join(out, 'manifest.json'), JSON.stringify(manifest, null, 2));
  await writeFile(path.join(out, 'NOTICE.txt'), `Technical artifacts: FeRD / FNFE-MPE, Apache-2.0.\nBASIC WL, EN16931 and EXTENDED: publisher France_RFE commit ${lock.publisherCommit} (Factur-X 1.09.2).\nMINIMUM and BASIC: official Factur-X 1.09 artifacts mirrored by Akretion, commit ${lock.mirrorCommit}.\nSource URLs and SHA-256 hashes: scripts/zugferd-sources.json.\nModification: code database bound as an inline XSLT document node, then compiled with SaxonJS xslt3 2.7. Rule expressions otherwise unchanged.\nNo French CTC extensions are run. No PDF/A or tax certification is provided.\nRights: https://www.ferd-net.de/en/ueber-uns/ressourcen-1/veroeffentlichungen/disclaimer-and-rights-of-use-zugferd\n`);
  console.log(`Prepared ${profiles.length} profiles and ${Object.keys(files).length} fingerprinted assets.`);
} finally {
  await rm(tmp, { recursive: true, force: true });
}