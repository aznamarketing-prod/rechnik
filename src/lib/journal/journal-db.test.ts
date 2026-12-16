import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { sha256Hex } from "@/lib/hash";
import { clearAllJournal, deleteJournalMonth, getAllJournalEntries, importJournalBackup, journalDocumentId, JournalBackupTooLargeError, parseJournalBackup, saveJournalEntry, serializeJournalBackup, type JournalInvoiceEntry } from "./journal-db";

const makeEntry = async (patch: Partial<JournalInvoiceEntry> = {}): Promise<JournalInvoiceEntry> => {
  const fileBlob = new TextEncoder().encode("<rechnung>Grüße</rechnung>");
  const buffer = fileBlob.buffer.slice(fileBlob.byteOffset, fileBlob.byteOffset + fileBlob.byteLength) as ArrayBuffer;
  return {
    id: "xrechnung:test", invoiceNumber: "RE-1", issueDate: "2026-11-02", dueDate: "2026-11-16", month: "2026-11",
    format: "xrechnung", documentType: "380", buyerName: "Müller GmbH", buyerCountry: "DE", taxMode: "standard19",
    totalNet: 100, totalVat: 19, totalGross: 119, vat19Base: 100, vat19Tax: 19, vat7Base: 0, vat7Tax: 0, vat0Base: 0,
    fileName: "2026-11_RE-1_Müller-GmbH_XRechnung.xml", fileBlob, sha256: await sha256Hex(buffer), createdAt: "2026-11-02T10:00:00.000Z", ...patch,
  };
};

beforeEach(async () => { await clearAllJournal(); });

describe("local invoice journal", () => {
  it("refuses to store anything without explicit consent", async () => {
    const value = await makeEntry();
    expect(await saveJournalEntry(value, false)).toEqual({ ok: false, reason: "no-consent" });
    expect(await getAllJournalEntries()).toEqual({ ok: true, value: [], skipped: 0 });
  });

  it("stores exact bytes and deletes one month independently", async () => {
    const november = await makeEntry();
    const october = await makeEntry({ id: "xrechnung:october", month: "2026-10", issueDate: "2026-10-01" });
    expect((await saveJournalEntry(november, true)).ok).toBe(true);
    expect((await saveJournalEntry(october, true)).ok).toBe(true);
    expect((await deleteJournalMonth("2026-11")).ok).toBe(true);
    const remaining = await getAllJournalEntries();
    expect(remaining.ok && remaining.value.map((item) => item.month)).toEqual(["2026-10"]);
  });

  it("round-trips a backup including umlauts and exact file bytes", async () => {
    const original = await makeEntry();
    const backup = serializeJournalBackup([original], new Date("2026-11-23T12:00:00Z"));
    const parsed = await parseJournalBackup(backup);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value[0]?.buyerName).toBe("Müller GmbH");
      expect(new TextDecoder().decode(parsed.value[0]?.fileBlob)).toBe("<rechnung>Grüße</rechnung>");
    }
    expect(await importJournalBackup(backup, true)).toEqual({ ok: true, value: 1 });
  });

  it("writes Rechnik backups and still accepts legacy eRechnungWerk backups", async () => {
    const original = await makeEntry();
    const backup = serializeJournalBackup([original]);
    expect(JSON.parse(backup)).toMatchObject({ application: "Rechnik" });
    const legacy = JSON.parse(backup) as { application: string };
    legacy.application = "eRechnungWerk";
    const parsed = await parseJournalBackup(JSON.stringify(legacy));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.value).toHaveLength(1);
  });

  it("rejects a backup whose file bytes no longer match the checksum", async () => {
    const original = await makeEntry();
    const raw = JSON.parse(serializeJournalBackup([original])) as { entries: Array<{ fileBase64: string }> };
    raw.entries[0]!.fileBase64 = btoa("tampered");
    expect(await parseJournalBackup(JSON.stringify(raw))).toEqual({ ok: false, reason: "corrupt" });
  });

  it("keeps one row per business document when it is downloaded again with different bytes", async () => {
    const seller = { vatId: "DE123456789", taxNumber: "", name: "Malerbetrieb" };
    const id = journalDocumentId({ documentType: "380", invoiceNumber: " re-1 ", issueDate: "2026-11-02", seller });
    expect(id).toBe(journalDocumentId({ documentType: "380", invoiceNumber: "RE-1", issueDate: "2026-11-02", seller }));
    expect(id).not.toBe(journalDocumentId({ documentType: "381", invoiceNumber: "RE-1", issueDate: "2026-11-02", seller }));
    const first = await makeEntry({ id });
    const secondBlob = new TextEncoder().encode("%PDF-1.7 neuer Zeitstempel");
    const second = await makeEntry({ id, fileBlob: secondBlob, sha256: await sha256Hex(secondBlob.buffer.slice(0) as ArrayBuffer), format: "zugferd", fileName: "2026-11_RE-1.pdf" });
    expect((await saveJournalEntry(first, true)).ok).toBe(true);
    expect((await saveJournalEntry(second, true)).ok).toBe(true);
    const all = await getAllJournalEntries();
    expect(all.ok && all.value.length).toBe(1);
    expect(all.ok && all.value[0]?.format).toBe("zugferd");
  });

  it("refuses to save an entry whose checksum does not match its file", async () => {
    const entry = await makeEntry({ sha256: "0".repeat(64) });
    expect(await saveJournalEntry(entry, true)).toEqual({ ok: false, reason: "corrupt" });
  });

  it("leaves out stored rows whose bytes were changed afterwards", async () => {
    expect((await saveJournalEntry(await makeEntry(), true)).ok).toBe(true);
    const tampered = await makeEntry({ id: "xrechnung:tampered", sha256: "f".repeat(64) });
    await new Promise<void>((resolve, reject) => {
      const open = indexedDB.open("erechnungwerk-journal", 1);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction("invoices", "readwrite");
        tx.objectStore("invoices").put(tampered);
        tx.oncomplete = () => { open.result.close(); resolve(); };
      };
    });
    const all = await getAllJournalEntries();
    expect(all).toMatchObject({ ok: true, skipped: 1 });
    expect(all.ok && all.value.map((entry) => entry.id)).toEqual(["xrechnung:test"]);
  });

  it("refuses to write a backup that would exceed the restore limit", async () => {
    const entry = await makeEntry();
    expect(() => serializeJournalBackup([entry], new Date(), 1000)).toThrow(JournalBackupTooLargeError);
    expect(() => serializeJournalBackup([entry], new Date(), 1_000_000)).not.toThrow();
  });
});
