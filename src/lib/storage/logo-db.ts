/** IndexedDB storage for the normalised (opaque JPEG) seller logo. Only written after
 *  the user's explicit storage consent (ProfileManager); reads re-verify JPEG magic bytes. */
const DB = "erechnungwerk_assets";
const STORE = "branding";
const KEY = "seller_logo";
const MAX_BYTES = 2 * 1024 * 1024;

function open(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

type RunResult<T> = { ok: true; value: T } | { ok: false };

/** Resolves only when the whole transaction has committed (oncomplete), never on request success alone. */
async function run<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>): Promise<RunResult<T>> {
  const db = await open();
  if (!db) return { ok: false };
  return new Promise((resolve) => {
    let settled = false;
    const finish = (result: RunResult<T>) => { if (settled) return; settled = true; db.close(); resolve(result); };
    try {
      const tx = db.transaction(STORE, mode);
      const req = op(tx.objectStore(STORE));
      tx.oncomplete = () => finish({ ok: true, value: req.result });
      tx.onerror = () => finish({ ok: false });
      tx.onabort = () => finish({ ok: false });
    } catch { finish({ ok: false }); }
  });
}

export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

export async function saveLogoBlob(dataUrl: string): Promise<boolean> {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!m?.[1]) return false;
  const bytes = Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0));
  if (bytes.length === 0 || bytes.length > MAX_BYTES || !isJpeg(bytes)) return false;
  return (await run("readwrite", (s) => s.put(new Blob([bytes], { type: "image/jpeg" }), KEY))).ok;
}

export async function loadLogoBlob(): Promise<string | null> {
  const result = await run<unknown>("readonly", (s) => s.get(KEY));
  const blob = result.ok ? result.value : null;
  if (!(blob instanceof Blob) || blob.size === 0 || blob.size > MAX_BYTES) return null;
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if (!isJpeg(bytes)) return null;
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:image/jpeg;base64,${btoa(bin)}`;
}

/** True once the logo is gone (or IndexedDB does not exist, so nothing can be stored). */
export async function deleteLogoBlob(): Promise<boolean> {
  if (typeof indexedDB === "undefined") return true;
  return (await run("readwrite", (s) => s.delete(KEY))).ok;
}
