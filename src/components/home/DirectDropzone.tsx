import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState, type ChangeEvent, type DragEvent, type KeyboardEvent } from "react";
import { FileCheck2, LoaderCircle, Lock, ServerOff, Sparkles, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CancellableTask, IngestionSuccess } from "@/lib/ingestion/run-ingestion";
import { preloadIngestion, warmIngestion } from "@/lib/ingestion/preload-ingestion";
import { toProcessingError } from "@/lib/processing-error";
import { cn } from "@/lib/utils";
import { useViewerStore } from "@/store/viewer-store";

const ACCEPTED = /\.(xml|pdf)$/i;
export const DROPZONE_ID = "rechnung-pruefen-dropzone";

/** Hero drop area: runs the existing local ingestion worker, then opens the full viewer. */
export function DirectDropzone() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const task = useRef<CancellableTask<IngestionSuccess> | null>(null);
  const sequence = useRef(0);
  const ownedJob = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => () => {
    sequence.current += 1;
    task.current?.cancel();
    const state = useViewerStore.getState();
    if (state.isProcessing && state.currentJobId === ownedJob.current) state.cancelJob();
  }, []);

  const processFile = async (file: File) => {
    setLocalError(null);
    if (!ACCEPTED.test(file.name)) {
      setLocalError("Bitte wählen Sie eine XML-Datei (.xml) oder eine ZUGFeRD-PDF-Datei (.pdf) aus.");
      return;
    }
    task.current?.cancel();
    const requestId = ++sequence.current;
    const { startJob, completeJob, failJob } = useViewerStore.getState();
    const jobId = startJob();
    ownedJob.current = jobId;
    setBusy(file.name);
    try {
      const { startInvoiceIngestion } = await preloadIngestion();
      if (requestId !== sequence.current || useViewerStore.getState().currentJobId !== jobId) return;
      const current = startInvoiceIngestion(file, jobId);
      task.current = current;
      completeJob(jobId, await current.promise);
    } catch (caught) {
      if (requestId === sequence.current) failJob(jobId, toProcessingError(caught));
    } finally {
      if (requestId === sequence.current) {
        task.current = null;
        setBusy(null);
      }
    }
    if (requestId === sequence.current && useViewerStore.getState().currentJobId === jobId) void navigate({ to: "/de/pruefen" });
  };

  const loadSample = async () => {
    setBusy("Beispielrechnung");
    try {
      const { buildSampleInvoiceFile } = await import("@/data/sample-invoice");
      await processFile(buildSampleInvoiceFile());
    } catch {
      setBusy(null);
      setLocalError("Die Beispielrechnung konnte nicht geladen werden. Bitte versuchen Sie es erneut.");
    }
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer.files[0];
    if (file && !busy) void processFile(file);
  };

  const onInput = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) void processFile(file);
    event.target.value = "";
  };

  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.key === "Enter" || event.key === " ") && !busy) {
      event.preventDefault();
      inputRef.current?.click();
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-3 shadow-[var(--shadow-soft)] sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-3 px-1 text-xs">
        <span className="font-medium text-foreground">Rechnung prüfen</span>
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden />
          {busy ? "Prüft lokal …" : "Bereit · läuft in Ihrem Browser"}
        </span>
      </div>
      <div
        id={DROPZONE_ID}
        role="button"
        tabIndex={0}
        aria-label="Rechnungsdatei auswählen oder hierher ziehen"
        aria-busy={busy !== null}
        onClick={() => !busy && inputRef.current?.click()}
        onKeyDown={onKey}
        onPointerEnter={warmIngestion}
        onFocus={warmIngestion}
        onDragEnter={warmIngestion}
        onTouchStart={warmIngestion}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex min-h-52 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-5 py-8 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          dragging ? "border-primary bg-primary/10 ring-4 ring-primary/15" : "border-border bg-muted/40 hover:border-primary/60 hover:bg-primary/5",
          busy && "cursor-progress",
        )}
      >
        {busy ? (
          <>
            <LoaderCircle className="h-9 w-9 animate-spin text-primary" aria-hidden />
            <p className="mt-4 font-medium text-foreground">Wird auf Ihrem Gerät gelesen …</p>
            <p className="mt-1 max-w-full truncate text-sm text-muted-foreground">{busy}</p>
          </>
        ) : (
          <>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary"><Upload className="h-6 w-6" aria-hidden /></span>
            <p className="mt-4 text-base font-semibold text-foreground">E-Rechnung hierher ziehen</p>
            <p className="mt-1 text-sm text-muted-foreground">oder <span className="font-medium text-primary underline underline-offset-4">Datei auswählen</span> · XML oder ZUGFeRD-PDF</p>
          </>
        )}
        <input ref={inputRef} type="file" accept=".xml,.pdf,application/xml,text/xml,application/pdf" className="sr-only" tabIndex={-1} onChange={onInput} />
      </div>

      {localError && (
        <div role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-foreground">
          <p className="flex-1">{localError}</p>
          <button type="button" aria-label="Hinweis schließen" onClick={() => setLocalError(null)} className="text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
        </div>
      )}

      <div className="mt-3 flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          <li className="flex items-center gap-1.5"><Lock className="h-3.5 w-3.5 text-success" aria-hidden />Verarbeitung im Browser</li>
          <li className="flex items-center gap-1.5"><ServerOff className="h-3.5 w-3.5 text-success" aria-hidden />Kein Datei-Upload</li>
          <li className="flex items-center gap-1.5"><FileCheck2 className="h-3.5 w-3.5 text-success" aria-hidden />Prüfregeln nach Spezifikation</li>
        </ul>
        <Button type="button" variant="outline" size="sm" disabled={busy !== null} onClick={() => void loadSample()}>
          <Sparkles className="h-4 w-4" aria-hidden /> Beispiel ansehen
        </Button>
      </div>
    </div>
  );
}
