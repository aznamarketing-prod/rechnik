/// <reference lib="webworker" />
import { DOMImplementation, DOMParser as XmlDomParser, XMLSerializer as XmlDomSerializer } from "@xmldom/xmldom";
import { validateXML, memoryPages } from "xmllint-wasm";
import { KOSIT_BASE_PATH, PEPPOL_BASE_PATH, ZUGFERD_BASE_PATH, runOfficialWithAdapters, type KositEngineAdapter, type KositProgress } from "./engine";
import { loadWorkerRuntime, toAbsoluteUrl } from "./asset-url";
import { EXTENDED_SEF_PIN, assertPinnedAsset } from "./pinned-asset";

const workerScope = self as unknown as DedicatedWorkerGlobalScope & Record<string, unknown>;
const implementation = new DOMImplementation();
const initialDocument = implementation.createDocument(null, "worker", null);
workerScope["DOMParser"] = XmlDomParser;
workerScope["XMLSerializer"] = XmlDomSerializer;
class WorkerNode {
  static [Symbol.hasInstance](value: unknown): boolean {
    return typeof value === "object" && value !== null && "nodeType" in value && typeof value.nodeType === "number";
  }
}
workerScope["Node"] = WorkerNode;
workerScope["Document"] = initialDocument.constructor;
workerScope["DocumentFragment"] = initialDocument.createDocumentFragment().constructor;
workerScope["document"] = initialDocument;
// The vendor runtime is a classic browser script. Predeclare its global bindings
// so loading it as a strict ES module works without eval or altered vendor bytes.
workerScope["window"] = workerScope;
workerScope["Resources"] = undefined;
workerScope["abstractNode"] = undefined;
workerScope["HostPlatform"] = undefined;

type SaxonTransform = (options: Record<string, unknown>, sync: "async") => Promise<{ principalResult: string }>;

let saxonPromise: Promise<SaxonTransform> | undefined;
async function loadSaxon(baseUrl: string): Promise<SaxonTransform> {
  const scriptUrl = toAbsoluteUrl(`${KOSIT_BASE_PATH}engine/SaxonJS2.rt.js`, baseUrl);
  saxonPromise ??= loadWorkerRuntime(
    scriptUrl,
    typeof importScripts === "function" ? (url) => importScripts(url) : undefined,
    (url) => import(/* @vite-ignore */ url),
  ).then(() => {
    const saxon = workerScope["SaxonJS"] as { transform: SaxonTransform } | undefined;
    if (!saxon) throw new Error("Die lokale SaxonJS-Laufzeit konnte nicht geladen werden.");
    return saxon.transform;
  });
  return saxonPromise;
}

async function readBytes(basePath: string, relativePath: string, baseUrl: string): Promise<ArrayBuffer> {
  let url = toAbsoluteUrl(`${basePath}${relativePath}`, baseUrl);
  const isExtendedRules = basePath === ZUGFERD_BASE_PATH && relativePath === "extended/rules.sef.json";
  if (isExtendedRules) {
    const pointerResponse = await fetch(toAbsoluteUrl(`${basePath}${relativePath}.asset.json`, baseUrl));
    if (!pointerResponse.ok) throw new Error("Die EXTENDED-Prüfdatei konnte nicht geladen werden.");
    const pointer = await pointerResponse.json() as { url: string };
    url = toAbsoluteUrl(pointer.url, baseUrl);
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Lokale Prüfdatei konnte nicht geladen werden (${response.status}).`);
  const bytes = await response.arrayBuffer();
  // The EXTENDED rules come from asset storage, not the app bundle: verify them before use.
  if (isExtendedRules) await assertPinnedAsset(bytes, EXTENDED_SEF_PIN, "Die EXTENDED-Prüfdatei");
  return bytes;
}

async function readText(basePath: string, relativePath: string, baseUrl: string): Promise<string> {
  return new TextDecoder("utf-8", { fatal: true }).decode(await readBytes(basePath, relativePath, baseUrl));
}

workerScope.onmessage = async (event: MessageEvent<{ xml: string; baseUrl: string }>) => {
  try {
    const { baseUrl } = event.data;
    const adapter = (basePath: string): KositEngineAdapter => ({
      readBytes: (relativePath) => readBytes(basePath, relativePath, baseUrl),
      readText: (relativePath) => readText(basePath, relativePath, baseUrl),
      validateSchema: async ({ xml, schema, preload }) => validateXML({
        xml: { fileName: "invoice.xml", contents: xml },
        schema,
        preload,
        maxMemoryPages: memoryPages.GiB,
      }),
      transform: async (stylesheetInternal, sourceText) => {
        const transform = await loadSaxon(baseUrl);
        const output = await transform({ stylesheetInternal, sourceText, destination: "serialized" }, "async");
        return output.principalResult;
      },
    });
    const result = await runOfficialWithAdapters(event.data.xml, { kosit: adapter(KOSIT_BASE_PATH), zugferd: adapter(ZUGFERD_BASE_PATH), peppol: adapter(PEPPOL_BASE_PATH) }, (progress: KositProgress) => workerScope.postMessage({ type: "progress", progress }));
    workerScope.postMessage({ type: "result", result });
  } catch (error) {
    workerScope.postMessage({ type: "error", message: error instanceof Error ? error.message : "Unbekannter Fehler bei der KoSIT-Prüfung." });
  }
};
