/** Worker asset paths are app-relative, even when pinned paths begin with '/'. */
export function toAbsoluteUrl(rawUrl: string, baseUrl: string): string {
  const base = new URL(baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error("Die Basis-URL für Prüfdateien muss HTTP oder HTTPS verwenden.");
  }
  const absolute = /^(?:[a-zA-Z][a-zA-Z0-9+.-]*:|\/\/)/.test(rawUrl);
  const resolved = new URL(absolute ? rawUrl : rawUrl.replace(/^\/+/, ""), base);
  if (resolved.protocol !== "https:" && resolved.protocol !== "http:") {
    throw new Error("Prüfdateien müssen über HTTP oder HTTPS geladen werden.");
  }
  return resolved.href;
}

/** A document-derived base is passed explicitly: blob workers have no usable URL base. */
export function resolveDocumentBaseUrl(): string {
  if (typeof document === "undefined") {
    throw new Error("Die lokale Prüfung kann nur im Browser gestartet werden.");
  }
  // BASE_URL follows normal document URL semantics (a leading slash means host root).
  const base = new URL(import.meta.env.BASE_URL || "/", document.baseURI);
  if (base.protocol !== "https:" && base.protocol !== "http:") {
    throw new Error("Die Basis-URL für Prüfdateien muss HTTP oder HTTPS verwenden.");
  }
  return base.href.endsWith("/") ? base.href : `${base.href}/`;
}

/** Module workers expose importScripts too, but throw when it is called. */
export async function loadWorkerRuntime(
  url: string,
  classicLoader: ((url: string) => void) | undefined,
  moduleLoader: (url: string) => Promise<unknown>,
): Promise<void> {
  if (classicLoader) {
    try {
      classicLoader(url);
      return;
    } catch (error) {
      // Only the module-worker restriction permits fallback. Network/script errors stay errors.
      if (!(error instanceof TypeError) || !/module/i.test(error.message)) throw error;
    }
  }
  await moduleLoader(url);
}