import type { KositResult, ProcessingError } from "@/types/invoice";
import type { KositProgress } from "./engine";
import { resolveDocumentBaseUrl } from "./asset-url";
import KositWorker from "./kosit.worker.ts?worker&inline";

const TIMEOUT_MS = 30_000;

export interface KositTask {
  promise: Promise<KositResult>;
  cancel: () => void;
}

/** Runs one official check in a disposable worker; cancellation is a hard stop. */
export function startKositValidation(
  xml: string,
  onProgress: (progress: KositProgress) => void = () => undefined,
  timeoutMs = TIMEOUT_MS,
  baseUrl = resolveDocumentBaseUrl(),
): KositTask {
  let settled = false;
  let rejectTask: (error: ProcessingError) => void = () => undefined;
  let worker: Worker | undefined;
  let timeout = 0;

  const settleOnce = (action: () => void) => {
    if (settled) return;
    settled = true;
    window.clearTimeout(timeout);
    worker?.terminate();
    worker = undefined;
    action();
  };

  const promise = new Promise<KositResult>((resolve, reject) => {
    rejectTask = reject;
    try {
      worker = new KositWorker();
    } catch {
      settleOnce(() => reject({ code: "INTERNAL_ENGINE_ERROR", message: "Die lokale Prüfmaschine konnte nicht gestartet werden." }));
      return;
    }

    timeout = window.setTimeout(() => {
      settleOnce(() => rejectTask({ code: "RESOURCE_LIMIT_EXCEEDED", message: "Die Prüfung wurde nach 30 Sekunden beendet. Bitte versuchen Sie es erneut." }));
    }, timeoutMs);

    worker.onmessage = (event: MessageEvent<{ type: string; result?: KositResult; progress?: KositProgress; message?: string }>) => {
      if (settled) return;
      if (event.data.type === "progress" && event.data.progress) onProgress(event.data.progress);
      if (event.data.type === "result" && event.data.result) {
        const result = event.data.result;
        settleOnce(() => resolve(result));
      }
      if (event.data.type === "error") {
        settleOnce(() => reject({ code: "INTERNAL_ENGINE_ERROR", message: event.data.message ?? "Die Prüfung konnte nicht abgeschlossen werden." }));
      }
    };
    worker.onerror = () => {
      settleOnce(() => rejectTask({ code: "INTERNAL_ENGINE_ERROR", message: "Die lokale Prüfmaschine konnte nicht gestartet werden." }));
    };
    worker.onmessageerror = () => {
      settleOnce(() => rejectTask({ code: "INTERNAL_ENGINE_ERROR", message: "Nachrichtenübertragung zum Worker fehlgeschlagen." }));
    };
    worker.postMessage({ xml, baseUrl });
  });

  return {
    promise,
    cancel: () => {
      settleOnce(() => rejectTask({ code: "OPERATION_CANCELLED", message: "Die Prüfung wurde abgebrochen." }));
    },
  };
}

export function runKositValidation(xml: string, onProgress: (progress: KositProgress) => void = () => undefined): Promise<KositResult> {
  return startKositValidation(xml, onProgress).promise;
}
