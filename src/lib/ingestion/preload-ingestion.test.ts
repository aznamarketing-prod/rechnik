import { beforeEach, describe, expect, it, vi } from "vitest";

describe("retryable ingestion loading", () => {
  beforeEach(() => { vi.resetModules(); vi.doUnmock("./run-ingestion"); });
  it("does not load the engine until requested, then shares one promise", async () => {
    const factory = vi.fn(() => ({ startInvoiceIngestion: vi.fn() }));
    vi.doMock("./run-ingestion", factory);
    const { preloadIngestion } = await import("./preload-ingestion");
    expect(factory).not.toHaveBeenCalled();
    const first = preloadIngestion();
    expect(preloadIngestion()).toBe(first);
    await first;
    expect(factory).toHaveBeenCalledTimes(1);
    expect(preloadIngestion()).toBe(first);
  });
  it("clears a rejected load so the next request can retry", async () => {
    vi.doMock("./run-ingestion", () => { throw new Error("offline"); });
    const { preloadIngestion } = await import("./preload-ingestion");
    const first = preloadIngestion();
    await expect(first).rejects.toThrow();
    vi.doMock("./run-ingestion", () => ({ startInvoiceIngestion: vi.fn() }));
    const retry = preloadIngestion();
    expect(retry).not.toBe(first);
    await expect(retry).resolves.toHaveProperty("startInvoiceIngestion");
  });
});