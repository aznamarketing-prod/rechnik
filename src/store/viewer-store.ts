import { create } from "zustand";
import type { IngestedFileInfo } from "@/lib/file-ingestion";
import type { KositResult, ProcessingError, UnifiedInvoice, ValidationResult } from "@/types/invoice";

interface ViewerSuccess {
  fileInfo: IngestedFileInfo;
  rawXml: string;
  invoice?: UnifiedInvoice | null;
  validation?: ValidationResult | null;
}

interface ViewerState {
  currentJobId: number;
  isProcessing: boolean;
  activeWorker: "ingestion" | "kosit" | null;
  error: ProcessingError | null;
  fileInfo: IngestedFileInfo | null;
  rawXml: string | null;
  invoice: UnifiedInvoice | null;
  validation: ValidationResult | null;
  kosit: KositResult | null;
  kositRunning: boolean;
  kositError: ProcessingError | null;
  startJob: () => number;
  completeJob: (jobId: number, data: ViewerSuccess) => void;
  failJob: (jobId: number, error: ProcessingError) => void;
  startKosit: (jobId: number) => void;
  completeKosit: (jobId: number, result: KositResult) => void;
  failKosit: (jobId: number, error: ProcessingError) => void;
  cancelJob: () => void;
  reset: () => void;
}

const emptyResult = {
  isProcessing: false,
  activeWorker: null,
  error: null,
  fileInfo: null,
  rawXml: null,
  invoice: null,
  validation: null,
  kosit: null,
  kositRunning: false,
  kositError: null,
} as const;

export const useViewerStore = create<ViewerState>((set) => ({
  currentJobId: 0,
  ...emptyResult,
  startJob: () => {
    let jobId = 0;
    set((state) => {
      jobId = state.currentJobId + 1;
      return { ...emptyResult, currentJobId: jobId, isProcessing: true, activeWorker: "ingestion" as const };
    });
    return jobId;
  },
  completeJob: (jobId, data) =>
    set((state) => {
      if (jobId !== state.currentJobId) return state;
      return {
        ...emptyResult,
        fileInfo: data.fileInfo,
        rawXml: data.rawXml,
        invoice: data.invoice ?? null,
        validation: data.validation ?? null,
      };
    }),
  failJob: (jobId, error) =>
    set((state) => {
      if (jobId !== state.currentJobId) return state;
      return { ...emptyResult, error };
    }),
  startKosit: (jobId) =>
    set((state) => jobId === state.currentJobId ? { activeWorker: "kosit" as const, kosit: null, kositRunning: true, kositError: null } : state),
  completeKosit: (jobId, result) =>
    set((state) => jobId === state.currentJobId ? { activeWorker: null, kosit: result, kositRunning: false, kositError: null } : state),
  failKosit: (jobId, error) =>
    set((state) => jobId === state.currentJobId ? { activeWorker: null, kosit: null, kositRunning: false, kositError: error } : state),
  cancelJob: () => set((state) => ({ ...emptyResult, currentJobId: state.currentJobId + 1 })),
  reset: () => set((state) => ({ ...emptyResult, currentJobId: state.currentJobId + 1 })),
}));
