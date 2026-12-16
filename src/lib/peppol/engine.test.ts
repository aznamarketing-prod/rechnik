import { readFile } from 'node:fs/promises';
import path from 'node:path';
import SaxonJS from 'saxon-js';
import { memoryPages, validateXML } from 'xmllint-wasm';
import { describe, expect, it } from 'vitest';
import { runKositWithAdapter, runOfficialWithAdapters, type KositEngineAdapter } from '../kosit/engine';
import { KOSIT_MANIFEST_SHA256, PEPPOL_MANIFEST_SHA256 } from '../kosit/pinned';

const adapterFor = (base: string): KositEngineAdapter => ({
  readBytes: async (relative) => {
    const bytes = await readFile(path.join(base, relative));
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  },
  readText: (relative) => readFile(path.join(base, relative), 'utf8'),
  validateSchema: ({ xml, schema, preload }) => validateXML({ xml: { fileName: 'invoice.xml', contents: xml }, schema, preload, maxMemoryPages: memoryPages.GiB }),
  transform: async (stylesheetInternal, sourceText) => (await SaxonJS.transform({ stylesheetInternal, sourceText, destination: 'serialized' }, 'async')).principalResult,
});
const peppol = adapterFor('public/peppol/3.0.22');
const adapters = { kosit: adapterFor('public/kosit/v2026-08-31'), zugferd: adapterFor('public/zugferd/2026-11-pinned'), peppol };
const fixture = (name: string) => readFile(`src/lib/peppol/fixtures/${name}`, 'utf8');
const errors = (result: Awaited<ReturnType<typeof runOfficialWithAdapters>>) => result.findings.filter((f) => f.severity === 'error').map((f) => f.ruleId);

describe('local Peppol BIS Billing 3.0 validation', () => {
  it('accepts the official invoice example through all three stages', async () => {
    const result = await runOfficialWithAdapters(await fixture('base-example.xml'), adapters);
    expect(result.validator).toBe('peppol');
    expect(result.performedStages).toEqual(['schema', 'en16931', 'peppol']);
    expect(errors(result)).toEqual([]);
    expect(result.accepted).toBe(true);
  }, 60000);

  it('accepts the official credit note example', async () => {
    const result = await runOfficialWithAdapters(await fixture('base-creditnote-correction.xml'), adapters);
    expect(result.scenarioName).toBe('Peppol BIS Billing 3.0 (UBL CreditNote)');
    expect(result.accepted).toBe(true);
  }, 60000);

  it('rejects an invoice without buyer reference and order reference (R003)', async () => {
    const xml = (await fixture('base-example.xml')).replace(/<cbc:BuyerReference>[^<]*<\/cbc:BuyerReference>/, '').replace(/<cac:OrderReference>[\s\S]*?<\/cac:OrderReference>/, '');
    expect(errors(await runOfficialWithAdapters(xml, adapters))).toContain('PEPPOL-EN16931-R003');
  }, 60000);

  it('rejects a changed amount due (BR-CO-16)', async () => {
    const xml = (await fixture('base-example.xml')).replace(/(<cbc:PayableAmount currencyID="EUR">)[^<]*/, '$19999.99');
    expect(errors(await runOfficialWithAdapters(xml, adapters))).toContain('BR-CO-16');
  }, 60000);

  it('rejects an unknown electronic address scheme', async () => {
    const xml = (await fixture('base-example.xml')).replace('schemeID="0088"', 'schemeID="1234"');
    expect(errors(await runOfficialWithAdapters(xml, adapters)).some((id) => /CL008|BR-62|BR-CL-25/.test(id))).toBe(true);
  }, 60000);

  it('treats a lookalike identifier as unsupported, not as a rejected Peppol invoice', async () => {
    const xml = (await fixture('base-example.xml')).replace('poacc:billing:3.0</cbc:CustomizationID>', 'poacc:billing:3.0:evil</cbc:CustomizationID>');
    const result = await runOfficialWithAdapters(xml, adapters);
    expect(result.status).toBe('no_scenario');
    expect(result.accepted).toBeNull();
  }, 60000);

  it('routes an invalid Peppol ProfileID to the official R007 finding', async () => {
    const xml = (await fixture('base-example.xml')).replace('billing:01:1.0</cbc:ProfileID>', 'billing:99:1.0</cbc:ProfileID>');
    const result = await runKositWithAdapter(xml, peppol, () => undefined, PEPPOL_MANIFEST_SHA256);
    expect(result.status).toBe('completed');
    expect(errors(result)).toContain('PEPPOL-EN16931-R007');
  }, 60000);

  it('routes a missing Peppol ProfileID to the official R001 finding', async () => {
    const xml = (await fixture('base-example.xml')).replace(/\s*<cbc:ProfileID>[^<]*<\/cbc:ProfileID>/, '');
    const result = await runOfficialWithAdapters(xml, adapters);
    expect(result.validator).toBe('peppol');
    expect(result.status).toBe('completed');
    expect(errors(result)).toContain('PEPPOL-EN16931-R001');
  }, 60000);

  it('refuses a tampered rule file', async () => {
    const tampered: KositEngineAdapter = { ...peppol, readBytes: async (relative) => {
      const bytes = await peppol.readBytes(relative);
      if (!relative.endsWith('PEPPOL-EN16931-UBL.sef.json')) return bytes;
      return new TextEncoder().encode(`${new TextDecoder().decode(bytes)} `).buffer as ArrayBuffer;
    } };
    await expect(runKositWithAdapter(await fixture('base-example.xml'), tampered, () => undefined, PEPPOL_MANIFEST_SHA256)).rejects.toThrow(/Integritätsprüfung/);
  }, 60000);

  it('keeps XRechnung invoices on the KoSIT rules', async () => {
    const xml = (await readFile('src/lib/kosit/fixtures/ubl001.xml', 'utf8')).replace('@xrechnung.spec.id@', 'urn:cen.eu:en16931:2017#compliant#urn:xeinkauf.de:kosit:xrechnung_3.0');
    const result = await runOfficialWithAdapters(xml, adapters);
    expect(result.status).toBe('completed');
    expect(result.validator).toBe('kosit');
    expect(result.manifestSha256).toBe(KOSIT_MANIFEST_SHA256);
  }, 60000);
});
