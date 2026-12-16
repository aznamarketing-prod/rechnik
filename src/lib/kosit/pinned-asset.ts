/**
 * Integrity pin for rule files that are served from asset storage instead of the app bundle.
 * A file that differs in size or SHA-256 is rejected before the rule engine sees it (fail closed).
 */
export interface PinnedAsset {
  readonly byteLength: number;
  readonly sha256: string;
}

/** Compiled ZUGFeRD/Factur-X EXTENDED rules. Update both values whenever scripts/build-zugferd.mjs re-uploads the file. */
export const EXTENDED_SEF_PIN: PinnedAsset = {
  byteLength: 20336956,
  sha256: "a5bd8b09035bfbf2683451b8b3b9469b3b6b439679ea85679670a802ba19e98f",
};

export async function assertPinnedAsset(bytes: ArrayBuffer, pin: PinnedAsset, label: string): Promise<void> {
  if (bytes.byteLength !== pin.byteLength) {
    throw new Error(`Integritätsprüfung fehlgeschlagen: ${label} hat eine unerwartete Dateigröße.`);
  }
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error(`Integritätsprüfung nicht möglich: ${label} kann in diesem Browser nicht geprüft werden.`);
  const digest = new Uint8Array(await subtle.digest("SHA-256", bytes));
  const hex = Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("");
  if (hex !== pin.sha256) {
    throw new Error(`Integritätsprüfung fehlgeschlagen: ${label} stimmt nicht mit der hinterlegten Prüfsumme überein.`);
  }
}
