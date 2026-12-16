import { readFile } from 'node:fs/promises';
import path from 'node:path';
import SaxonJS from 'saxon-js';
import { validateXML, memoryPages } from 'xmllint-wasm';
import { describe, expect, it } from 'vitest';
import { parseSchematronFindings, runKositWithAdapter, runOfficialWithAdapters, selectScenario, type KositEngineAdapter, type KositManifest } from '../kosit/engine';
import { ZUGFERD_MANIFEST_SHA256 } from '../kosit/pinned';
import { buildAuditReport } from '../report';
import { parseInvoiceXml } from '../parser/xml-parser';
import { validateInvoice } from '../validator/rules';

const base = 'public/zugferd/2026-11-pinned';
const makeAdapter = (basePath: string): KositEngineAdapter => {
  const readBytes = async (relative: string): Promise<ArrayBuffer> => {
    if (basePath === base && relative === 'extended/rules.sef.json') {
      const pointer = JSON.parse(await readFile(path.join(basePath, `${relative}.asset.json`), 'utf8')) as { url: string };
      const response = await fetch(new URL(pointer.url, 'http://localhost:8080'));
      if (!response.ok) throw new Error('Public EXTENDED rule asset unavailable');
      return response.arrayBuffer();
    }
    const bytes = await readFile(path.join(basePath, relative));
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  };
  return {
    readBytes,
    readText: async (relative) => new TextDecoder('utf-8', { fatal: true }).decode(await readBytes(relative)),
    validateSchema: ({ xml, schema, preload }) => validateXML({ xml: { fileName: 'invoice.xml', contents: xml }, schema, preload, maxMemoryPages: memoryPages.GiB }),
    transform: async (stylesheetInternal, sourceText) => (await SaxonJS.transform({ stylesheetInternal, sourceText, destination: 'serialized' }, 'async')).principalResult,
  };
};
const adapter = makeAdapter(base);
const fixture = (profile: string) => readFile(`src/lib/zugferd/fixtures/${profile}.xml`, 'utf8');

describe('local ZUGFeRD official profile validation', () => {
  for (const [profile, label] of [['minimum', 'MINIMUM'], ['basicwl', 'BASIC WL'], ['basic', 'BASIC'], ['en16931', 'EN 16931'], ['extended', 'EXTENDED']]) {
    it(`checks ${label} using only that profile's assets`, async () => {
      if (!profile) throw new Error('Missing profile');
      const requested: string[] = [];
      const result = await runKositWithAdapter(await fixture(profile), { ...adapter, readBytes: (relative) => { requested.push(relative); return adapter.readBytes(relative); } }, () => undefined, ZUGFERD_MANIFEST_SHA256);
      expect(result.status).toBe('completed');
      expect(result.validator).toBe('zugferd');
      expect(result.profileName).toBe(label);
      expect(result.performedStages).toEqual(['schema', 'zugferd']);
      expect(result.findings.filter((f) => f.severity === 'error')).toEqual([]);
      expect(result.accepted).toBe(true);
      expect(requested.filter((file) => file !== 'manifest.json').every((file) => file.startsWith(`${profile}/`))).toBe(true);
    }, 30_000);
  }
  it('rejects a changed amount due with the official BR-CO-16 rule', async () => {
    const xml = (await fixture('en16931')).replace(/(<ram:DuePayableAmount[^>]*>)[^<]+/, '$199999.00');
    const result = await runOfficialWithAdapters(xml, { kosit: makeAdapter('public/kosit/v2026-08-31'), zugferd: adapter });
    expect(result.accepted).toBe(false);
    expect(result.validator).toBe('zugferd');
    expect(result.findings.some((f) => f.ruleId === 'BR-CO-16' && f.severity === 'error')).toBe(true);
  }, 30_000);
  it('rejects an invoice without its required document number at schema level', async () => {
    const xml = (await fixture('minimum')).replace(/(<rsm:ExchangedDocument>\s*)<ram:ID>[^<]+<\/ram:ID>/, '$1');
    const result = await runKositWithAdapter(xml, adapter, () => undefined, ZUGFERD_MANIFEST_SHA256);
    expect(result.accepted).toBe(false);
    expect(result.findings.some((f) => f.stage === 'schema')).toBe(true);
  }, 30_000);
  it('rejects an invalid currency through the embedded official code list', async () => {
    const xml = (await fixture('basic')).replace(/<ram:InvoiceCurrencyCode>[^<]+/, '<ram:InvoiceCurrencyCode>QQQ');
    const result = await runKositWithAdapter(xml, adapter, () => undefined, ZUGFERD_MANIFEST_SHA256);
    expect(result.accepted).toBe(false);
    expect(result.findings.some((f) => f.stage === 'zugferd' && f.severity === 'error')).toBe(true);
  }, 30_000);
  it('does not downgrade unknown profile extensions to EN16931', async () => {
    const xml = (await fixture('en16931')).replace('urn:cen.eu:en16931:2017', 'urn:cen.eu:en16931:2017#conformant#unknown');
    const manifest = JSON.parse(await adapter.readText('manifest.json')) as KositManifest;
    expect(selectScenario(manifest, xml)).toBeNull();
    expect((await runKositWithAdapter(xml, adapter, () => undefined, ZUGFERD_MANIFEST_SHA256)).status).toBe('no_scenario');
  });
  it('rejects DTD input before any official asset request', async () => {
    let reads = 0;
    const forbidden = { ...adapter, readBytes: async () => { reads++; return new ArrayBuffer(0); } };
    await expect(runOfficialWithAdapters('<!DOCTYPE invoice><invoice/>', { kosit: forbidden, zugferd: forbidden })).rejects.toThrow('DOCTYPE');
    expect(reads).toBe(0);
  });
  it('treats unflagged successful reports as information, not errors', () => {
    const result = parseSchematronFindings('<s:schematron-output xmlns:s="http://purl.oclc.org/dsdl/svrl"><s:successful-report><s:text>Unused attribute</s:text></s:successful-report><s:failed-assert id="CHECK"><s:text>Failure</s:text></s:failed-assert></s:schematron-output>', 'zugferd', {});
    expect(result.find((f) => f.message === 'Unused attribute')?.severity).toBe('info');
    expect(result.find((f) => f.ruleId === 'CHECK')?.severity).toBe('error');
  });
  it('applies the 2.5.2 EXTENDED optional line-tax cardinality and BR-FXEXT-CO-04', async () => {
    const xml = (await fixture('extended')).replace(/\s*<ram:CategoryCode>S<\/ram:CategoryCode>/, '');
    const result = await runKositWithAdapter(xml, adapter, () => undefined, ZUGFERD_MANIFEST_SHA256);
    expect(result.findings.some((finding) => finding.stage === 'schema')).toBe(false);
    expect(result.findings.some((finding) => finding.ruleId === 'BR-FXEXT-CO-04' && finding.severity === 'error')).toBe(true);
    expect(result.accepted).toBe(false);
  }, 30_000);
  it('uses the 2.5.2 replacement rule for an item attribute without a name', async () => {
    const xml = (await fixture('extended')).replace(/\s*<ram:Description>COULEUR<\/ram:Description>/, '');
    const result = await runKositWithAdapter(xml, adapter, () => undefined, ZUGFERD_MANIFEST_SHA256);
    expect(result.findings.some((finding) => finding.ruleId === 'BR-FXEXT-BR-54-1' && finding.severity === 'error')).toBe(true);
    expect(result.accepted).toBe(false);
  }, 30_000);
  it('exports ZUGFeRD provenance without mislabelling it as KoSIT', async () => {
    const xml = await fixture('minimum');
    const invoice = parseInvoiceXml(xml, false);
    const result = await runKositWithAdapter(xml, adapter, () => undefined, ZUGFERD_MANIFEST_SHA256);
    const report = buildAuditReport({ name: 'minimum.xml', size: 100, containerHash: 'abc', xmlHash: 'abc', isHybridContainer: false }, invoice, validateInvoice(invoice), result);
    expect(report.officialValidation?.validator).toBe('zugferd');
    expect(report.officialValidation?.fileFingerprints?.['minimum/rules.sef.json']).toMatch(/^[a-f0-9]{64}$/);
    expect('kosit' in report).toBe(false);
    expect(report.notChecked).not.toContain('PDF/A-3-Konformität');
    expect(report.notApplicable).toEqual(['PDF/A-3 (reine XML-Datei ohne PDF-Container)']);
    expect(report.notChecked).toContain('steuerliche Richtigkeit');
  }, 30_000);
});
describe('ZUGFeRD release labelling', () => {
  it('pairs Factur-X 1.09.x only with ZUGFeRD 2.5.x', async () => {
    const manifest = JSON.parse(await readFile(`${base}/manifest.json`, 'utf8')) as KositManifest;
    for (const scenario of manifest.scenarios) {
      expect(scenario.specification).toMatch(/^ZUGFeRD 2\.5(\.2)? \/ Factur-X 1\.09(\.2)? \//);
      expect(scenario.specification).not.toMatch(/2\.3/);
    }
  });
});
