type IngestionModule = typeof import("./run-ingestion");
let pending: Promise<IngestionModule> | null = null;

/** Cache successful loads; a failed network request must remain retryable. */
export function preloadIngestion(): Promise<IngestionModule> {
  pending ??= import("./run-ingestion").catch((error: unknown) => {
    pending = null;
    throw error;
  });
  return pending;
}

export function warmIngestion(): void {
  void preloadIngestion().catch(() => undefined);
}