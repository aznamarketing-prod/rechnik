import { MAX_FILE_BYTES } from "@/lib/file-ingestion";
import type { ProcessingError, UnifiedInvoice, ValidationResult } from "@/types/invoice";
import type { IngestedFileInfo } from "@/lib/file-ingestion";
import IngestionWorker from "./ingestion.worker.ts?worker&inline";
import type { IngestionWorkerOutput } from "./ingestion.worker";

export const INGESTION_TIMEOUT_MS = 25_000;

export interface IngestionSuccess {
  fileInfo: IngestedFileInfo;
  rawXml: string;
  invoice: UnifiedInvoice;
  validation: ValidationResult;
}

export interface CancellableTask<T> {
  promise: Promise<T>;
  cancel: () => void;
}

/** Reads the File once, then transfers ownership of its bytes to a disposable worker. */
export function startInvoiceIngestion(file: File, jobId: number, timeoutMs = INGESTION_TIMEOUT_MS): CancellableTask<IngestionSuccess> {
  let worker: Worker | undefined;
  let settled = false;
  let rejectTask: (error: ProcessingError) => void = () => undefined;
  let timeout = 0;

  const settleOnce = (action: () => void) => {
    if (settled) return;
    settled = true;
    window.clearTimeout(timeout);
    worker?.terminate();
    worker = undefined;
    action();
  };

  const promise = new Promise<IngestionSuccess>((resolve, reject) => {
    rejectTask = reject;
    if (file.size > MAX_FILE_BYTES) {
      settleOnce(() => reject({ code: "FILE_TOO_LARGE", message: "Die Datei ist größer als 25 MiB." }));
      return;
    }

    try {
      worker = new IngestionWorker();
    } catch {
      settleOnce(() => reject({ code: "INTERNAL_ENGINE_ERROR", message: "Die lokale Dateiverarbeitung konnte nicht gestartet werden." }));
      return;
    }

    timeout = window.setTimeout(() => {
      settleOnce(() => rejectTask({ code: "RESOURCE_LIMIT_EXCEEDED", message: "Die Dateiverarbeitung wurde nach 25 Sekunden sicher beendet." }));
    }, timeoutMs);

    worker.onmessage = (event: MessageEvent<IngestionWorkerOutput>) => {
      if (event.data.jobId !== jobId || settled) return;
      settleOnce(() => {
        if (event.data.type === "success") {
          const { fileInfo, rawXml, invoice, validation } = event.data;
          resolve({ fileInfo, rawXml, invoice, validation });
        } else {
          reject(event.data.error);
        }
      });
    };
    worker.onerror = () => {
      settleOnce(() => rejectTask({ code: "INTERNAL_ENGINE_ERROR", message: "Die lokale Dateiverarbeitung wurde aufgrund eines internen Fehlers abgebrochen." }));
    };
    worker.onmessageerror = () => {
      settleOnce(() => rejectTask({ code: "INTERNAL_ENGINE_ERROR", message: "Nachrichtenübertragung zum Worker fehlgeschlagen." }));
    };

    void file.arrayBuffer().then((buffer) => {
      if (settled || !worker) return;
      worker.postMessage({ jobId, fileName: file.name, buffer }, [buffer]);
    }).catch(() => {
      settleOnce(() => rejectTask({ code: "FILE_READ_FAILED", message: "Die Datei konnte nicht gelesen werden." }));
    });
  });

  return {
    promise,
    cancel: () => {
      settleOnce(() => rejectTask({ code: "OPERATION_CANCELLED", message: "Die Verarbeitung wurde abgebrochen." }));
    },
  };
}
