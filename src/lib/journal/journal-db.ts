import { z } from "zod";
import "@/lib/zod-jitless";
import { sha256Hex } from "@/lib/hash";
import type { CalculatedDocumentTotals } from "@/lib/generator/calculator";
import type { GeneratorDraft } from "@/lib/generator/model";

export const JOURNAL_CONSENT_KEY = "erechnungwerk.journal.optin";
export const MAX_JOURNAL_FILE_BYTES = 20 * 1024 * 1024;
/** One budget for writing and reading backups, so every exported backup can be restored. */
export const MAX_BACKUP_FILE_BYTES = 120 * 1024 * 1024;
const DB_NAME = "erechnungwerk-journal";
const STORE = "invoices";

const money = z.number().finite().min(-1_000_000_000_000).max(1_000_000_000_000);
const bytes = z.custom<Uint8Array>((value) => Object.prototype.toString.call(value) === "[object Uint8Array]")
  .refine((value) => value.length > 0 && value.length <= MAX_JOURNAL_FILE_BYTES);

const journalEntryBaseSchema = z.object({
  id: z.string().min(1).max(180),
  invoiceNumber: z.string().min(1).max(120),
  issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDate: z.string().max(10),
  month: z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])$/),
  format: z.enum(["zugferd", "xrechnung", "peppol"]),
  documentType: z.enum(["380", "381"]),
  buyerName: z.string().max(300),
  buyerCountry: z.string().regex(/^[A-Z]{2}$/),
  taxMode: z.string().max(40),
  totalNet: money,
  totalVat: money,
  totalGross: money,
  vat19Base: money,
  vat19Tax: money,
  vat7Base: money,
  vat7Tax: money,
  vat0Base: money,
  fileName: z.string().min(1).max(240).refine((name) => !/[\\/:*?"<>|\u0000-\u001f]/.test(name)),
  fileBlob: bytes,
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  createdAt: z.string().datetime(),
}).strict();
export const journalEntrySchema = journalEntryBaseSchema.refine((entry) => entry.issueDate.startsWith(entry.month));

export type JournalInvoiceEntry = z.infer<typeof journalEntrySchema>;
export type JournalFailure = { ok: false; reason: "no-consent" | "unavailable" | "quota" | "invalid" | "corrupt" };
export type JournalResult<T> = { ok: true; value: T } | JournalFailure;
export type JournalReadResult = { ok: true; value: JournalInvoiceEntry[]; skipped: number } | JournalFailure;

const exactBuffer = (data: Uint8Array): ArrayBuffer => data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength) as ArrayBuffer;
const hashMatches = async (entry: Pick<JournalInvoiceEntry, "fileBlob" | "sha256">): Promise<boolean> =>
  (await sha256Hex(exactBuffer(entry.fileBlob))) === entry.sha256;

/**
 * Stable business identity: the same document (type, number, date, seller) keeps one journal row,
 * even when re-downloaded or exported in another format. The latest downloaded file replaces the old one.
 */
export function journalDocumentId(draft: Pick<GeneratorDraft, "documentType" | "invoiceNumber" | "issueDate"> & { seller: Pick<GeneratorDraft["seller"], "vatId" | "taxNumber" | "name"> }): string {
  const sellerKey = draft.seller.vatId.trim() || draft.seller.taxNumber.trim() || draft.seller.name.trim();
  const number = encodeURIComponent(draft.invoiceNumber.trim().toLocaleUpperCase("de"));
  const seller = sellerKey ? `:${encodeURIComponent(sellerKey.toLocaleUpperCase("de"))}` : "";
  return `doc:${draft.documentType}:${draft.issueDate}:${number}${seller}`.slice(0, 180);
}

export function hasJournalConsent(): boolean {
  try { return typeof window !== "undefined" && window.localStorage.getItem(JOURNAL_CONSENT_KEY) === "true"; }
  catch { return false; }
}

export function setJournalConsent(enabled: boolean): boolean {
  try {
    if (typeof window === "undefined") return false;
    window.localStorage.setItem(JOURNAL_CONSENT_KEY, enabled ? "true" : "false");
    return true;
  } catch { return false; }
}

export function createJournalEntry(params: {
  draft: GeneratorDraft;
  totals: CalculatedDocumentTotals;
  fileName: string;
  bytes: Uint8Array;
  sha256: string;
  now?: Date;
}): JournalInvoiceEntry {
  const { draft, totals } = params;
  const subtotal = (rate: number) => totals.subtotals.find((item) => item.category === "S" && item.rate === rate);
  const vat19 = subtotal(19);
  const vat7 = subtotal(7);
  const vat0Base = totals.subtotals.filter((item) => item.category !== "S" || (item.rate !== 19 && item.rate !== 7))
    .reduce((sum, item) => sum + item.taxableAmount, 0);
  return {
    id: journalDocumentId(draft),
    invoiceNumber: draft.invoiceNumber,
    issueDate: draft.issueDate,
    dueDate: draft.documentType === "380" ? draft.dueDate : "",
    month: draft.issueDate.slice(0, 7),
    format: draft.format,
    documentType: draft.documentType,
    buyerName: draft.buyer.name,
    buyerCountry: draft.buyer.countryCode,
    taxMode: draft.taxMode,
    totalNet: totals.lineTotal,
    totalVat: totals.taxTotal,
    totalGross: totals.payable,
    vat19Base: vat19?.taxableAmount ?? 0,
    vat19Tax: vat19?.taxAmount ?? 0,
    vat7Base: vat7?.taxableAmount ?? 0,
    vat7Tax: vat7?.taxAmount ?? 0,
    vat0Base,
    fileName: params.fileName,
    fileBlob: new Uint8Array(params.bytes),
    sha256: params.sha256,
    createdAt: (params.now ?? new Date()).toISOString(),
  };
}

function openDatabase(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") { resolve(null); return; }
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("month", "month", { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

function failure(error: unknown): JournalFailure {
  return { ok: false, reason: error instanceof DOMException && /quota/i.test(error.name) ? "quota" : "unavailable" };
}

async function withStore<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T> | undefined): Promise<JournalResult<T | undefined>> {
  const db = await openDatabase();
  if (!db) return { ok: false, reason: "unavailable" };
  return new Promise((resolve) => {
    let value: T | undefined;
    let settled = false;
    const finish = (result: JournalResult<T | undefined>) => {
      if (settled) return;
      settled = true;
      db.close();
      resolve(result);
    };
    try {
      const transaction = db.transaction(STORE, mode);
      const request = action(transaction.objectStore(STORE));
      if (request) {
        request.onsuccess = () => { value = request.result; };
        request.onerror = () => finish(failure(request.error));
      }
      transaction.oncomplete = () => finish({ ok: true, value });
      transaction.onerror = () => finish(failure(transaction.error));
      transaction.onabort = () => finish(failure(transaction.error));
    } catch (error) { finish(failure(error)); }
  });
}

export async function saveJournalEntry(entry: JournalInvoiceEntry, consent: boolean): Promise<JournalResult<true>> {
  if (!consent) return { ok: false, reason: "no-consent" };
  const parsed = journalEntrySchema.safeParse(entry);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  if (!(await hashMatches(parsed.data))) return { ok: false, reason: "corrupt" };
  const result = await withStore("readwrite", (store) => store.put(parsed.data));
  return result.ok ? { ok: true, value: true } : result;
}

/** Reads every row, re-validates shape and file checksum, and leaves out (counts) damaged rows. */
export async function getAllJournalEntries(): Promise<JournalReadResult> {
  const result = await withStore("readonly", (store) => store.getAll());
  if (!result.ok) return result;
  const rows: unknown[] = Array.isArray(result.value) ? result.value : [];
  if (rows.length > 5000) return { ok: false, reason: "corrupt" };
  const valid: JournalInvoiceEntry[] = [];
  let skipped = 0;
  for (const row of rows) {
    const parsed = journalEntrySchema.safeParse(row);
    if (parsed.success && await hashMatches(parsed.data)) valid.push(parsed.data);
    else skipped += 1;
  }
  return { ok: true, skipped, value: valid.sort((a, b) => b.issueDate.localeCompare(a.issueDate) || b.createdAt.localeCompare(a.createdAt)) };
}

export async function deleteJournalMonth(month: string): Promise<JournalResult<true>> {
  if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month)) return { ok: false, reason: "invalid" };
  const result = await withStore("readwrite", (store) => {
    let last: IDBRequest<undefined> | undefined;
    const index = store.index("month");
    const cursorRequest = index.openCursor(IDBKeyRange.only(month));
    cursorRequest.onsuccess = () => {
      const cursor = cursorRequest.result;
      if (!cursor) return;
      last = store.delete(cursor.primaryKey);
      cursor.continue();
    };
    return last;
  });
  return result.ok ? { ok: true, value: true } : result;
}

export async function clearAllJournal(): Promise<JournalResult<true>> {
  const result = await withStore("readwrite", (store) => store.clear());
  return result.ok ? { ok: true, value: true } : result;
}

function toBase64(data: Uint8Array): string {
  let binary = "";
  for (let offset = 0; offset < data.length; offset += 0x8000) binary += String.fromCharCode(...data.subarray(offset, offset + 0x8000));
  return btoa(binary);
}

function fromBase64(value: string): Uint8Array {
  const binary = atob(value);
  const result = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) result[index] = binary.charCodeAt(index);
  return result;
}

export class JournalBackupTooLargeError extends Error {
  constructor() {
    super("Die Sicherung wäre größer als 120 MB und könnte nicht wieder eingelesen werden. Bitte laden Sie stattdessen die monatlichen Belegpakete herunter oder löschen Sie bereits gesicherte Monate.");
    this.name = "JournalBackupTooLargeError";
  }
}

/** Upper bound of the serialized size: base64 payload plus generous metadata per entry. */
export function estimateBackupBytes(entries: Pick<JournalInvoiceEntry, "fileBlob">[]): number {
  return 512 + entries.reduce((sum, entry) => sum + Math.ceil(entry.fileBlob.byteLength / 3) * 4 + 4096, 0);
}

export function serializeJournalBackup(entries: JournalInvoiceEntry[], now = new Date(), maxBytes = MAX_BACKUP_FILE_BYTES): string {
  const parsed = z.array(journalEntrySchema).max(5000).parse(entries);
  if (estimateBackupBytes(parsed) > maxBytes) throw new JournalBackupTooLargeError();
  const json = JSON.stringify({
    application: "Rechnik",
    kind: "local-invoice-journal",
    version: 1,
    exportedAt: now.toISOString(),
    entries: parsed.map(({ fileBlob, ...entry }) => ({ ...entry, fileBase64: toBase64(fileBlob) })),
  });
  if (new TextEncoder().encode(json).byteLength > maxBytes) throw new JournalBackupTooLargeError();
  return json;
}

const backupEntrySchema = journalEntryBaseSchema.omit({ fileBlob: true }).extend({ fileBase64: z.string().max(28_000_000) }).strict();
const backupSchema = z.object({
  application: z.enum(["Rechnik", "eRechnungWerk"]),
  kind: z.literal("local-invoice-journal"),
  version: z.literal(1),
  exportedAt: z.string().datetime(),
  entries: z.array(backupEntrySchema).max(5000),
}).strict();

export async function parseJournalBackup(text: string): Promise<JournalResult<JournalInvoiceEntry[]>> {
  if (text.length === 0 || text.length > MAX_BACKUP_FILE_BYTES) return { ok: false, reason: "invalid" };
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, reason: "corrupt" }; }
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "corrupt" };
  const entries: JournalInvoiceEntry[] = [];
  for (const item of parsed.data.entries) {
    try {
      const { fileBase64, ...metadata } = item;
      const fileBlob = fromBase64(fileBase64);
      if (fileBlob.byteLength === 0 || fileBlob.byteLength > MAX_JOURNAL_FILE_BYTES) return { ok: false, reason: "corrupt" };
      const entry = journalEntrySchema.parse({ ...metadata, fileBlob });
      if (!(await hashMatches(entry))) return { ok: false, reason: "corrupt" };
      entries.push(entry);
    } catch { return { ok: false, reason: "corrupt" }; }
  }
  return { ok: true, value: entries };
}

export async function importJournalBackup(text: string, consent: boolean): Promise<JournalResult<number>> {
  if (!consent) return { ok: false, reason: "no-consent" };
  const parsed = await parseJournalBackup(text);
  if (!parsed.ok) return parsed;
  if (parsed.value.length === 0) return { ok: true, value: 0 };
  const result = await withStore("readwrite", (store) => {
    let last: IDBRequest<IDBValidKey> | undefined;
    for (const entry of parsed.value) last = store.put(entry);
    return last;
  });
  return result.ok ? { ok: true, value: parsed.value.length } : result;
}
