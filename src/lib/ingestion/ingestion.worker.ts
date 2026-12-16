/// <reference lib="webworker" />
import { ingestInvoiceBuffer, type IngestedFileInfo } from "@/lib/file-ingestion";
import { parseInvoiceXml } from "@/lib/parser/xml-parser";
import { toProcessingError } from "@/lib/processing-error";
import { validateInvoice } from "@/lib/validator/rules";
import type { ProcessingError, UnifiedInvoice, ValidationResult } from "@/types/invoice";

export interface IngestionWorkerInput {
  jobId: number;
  fileName: string;
  buffer: ArrayBuffer;
}

export type IngestionWorkerOutput =
  | {
      type: "success";
      jobId: number;
      fileInfo: IngestedFileInfo;
      rawXml: string;
      invoice: UnifiedInvoice;
      validation: ValidationResult;
    }
  | { type: "error"; jobId: number; error: ProcessingError };

const scope = self as unknown as DedicatedWorkerGlobalScope;
scope.onmessage = async (event: MessageEvent<IngestionWorkerInput>) => {
  const { jobId, fileName, buffer } = event.data;
  try {
    const ingested = await ingestInvoiceBuffer(buffer, fileName);
    const invoice = parseInvoiceXml(ingested.rawXml, ingested.fileInfo.isHybridContainer);
    const validation = validateInvoice(invoice);
    const output: IngestionWorkerOutput = { type: "success", jobId, ...ingested, invoice, validation };
    scope.postMessage(output);
  } catch (error) {
    const output: IngestionWorkerOutput = { type: "error", jobId, error: toProcessingError(error) };
    scope.postMessage(output);
  }
};
