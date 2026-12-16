import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startInvoiceIngestion } from "@/lib/ingestion/run-ingestion";
import { startKositValidation } from "@/lib/kosit/run-kosit";
import type { KositResult } from "@/types/invoice";

interface MockWorker {
  onmessage: ((event: MessageEvent) => void) | null;
  onerror: (() => void) | null;
  onmessageerror: (() => void) | null;
  messages: unknown[];
  terminated: number;
  postMessage: (message: unknown) => void;
  terminate: () => void;
}

const ingestionMock = vi.hoisted(() => {
  const instances: MockWorker[] = [];
  let failConstruction = false;
  class Worker implements MockWorker {
    onmessage: ((event: MessageEvent) => void) | null = null;
    onerror: (() => void) | null = null;
    onmessageerror: (() => void) | null = null;
    messages: unknown[] = [];
    terminated = 0;
    constructor() {
      if (failConstruction) throw new Error("worker unavailable");
      instances.push(this);
    }
    postMessage(message: unknown) { this.messages.push(message); }
    terminate() { this.terminated += 1; }
  }
  return {
    instances,
    Worker,
    failConstruction: () => { failConstruction = true; },
    reset: () => { instances.length = 0; failConstruction = false; },
  };
});

const kositMock = vi.hoisted(() => {
  const instances: MockWorker[] = [];
  let failConstruction = false;
  class Worker implements MockWorker {
    onmessage: ((event: MessageEvent) => void) | null = null;
    onerror: (() => void) | null = null;
    onmessageerror: (() => void) | null = null;
    messages: unknown[] = [];
    terminated = 0;
    constructor() {
      if (failConstruction) throw new Error("worker unavailable");
      instances.push(this);
    }
    postMessage(message: unknown) { this.messages.push(message); }
    terminate() { this.terminated += 1; }
  }
  return {
    instances,
    Worker,
    failConstruction: () => { failConstruction = true; },
    reset: () => { instances.length = 0; failConstruction = false; },
  };
});

vi.mock("@/lib/ingestion/ingestion.worker.ts?worker&inline", () => ({ default: ingestionMock.Worker }));
vi.mock("@/lib/kosit/kosit.worker.ts?worker&inline", () => ({ default: kositMock.Worker }));

const result: KositResult = {
  status: "completed",
  accepted: true,
  configurationVersion: "test",
  specification: "test",
  checkedAt: "2026-11-23T00:00:00.000Z",
  durationMs: 1,
  manifestSha256: "abc",
  findings: [],
};

function fileWithRead(read: () => Promise<ArrayBuffer>): File {
  return { name: "invoice.xml", size: 100, arrayBuffer: read } as unknown as File;
}

beforeEach(() => {
  ingestionMock.reset();
  kositMock.reset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("ingestion worker lifecycle", () => {
  it("cancels before a late file read and never posts the buffer", async () => {
    let finishRead: ((buffer: ArrayBuffer) => void) | undefined;
    const task = startInvoiceIngestion(fileWithRead(() => new Promise((resolve) => { finishRead = resolve; })), 7);
    const worker = ingestionMock.instances[0];

    task.cancel();
    await expect(task.promise).rejects.toMatchObject({ code: "OPERATION_CANCELLED" });
    finishRead?.(new ArrayBuffer(4));
    await Promise.resolve();

    expect(worker?.terminated).toBe(1);
    expect(worker?.messages).toEqual([]);
  });

  it("settles and terminates only once after success and late failures", async () => {
    const task = startInvoiceIngestion(fileWithRead(async () => new ArrayBuffer(4)), 7);
    await Promise.resolve();
    await Promise.resolve();
    const worker = ingestionMock.instances[0];
    worker?.onmessage?.({ data: {
      jobId: 7,
      type: "success",
      fileInfo: { name: "invoice.xml", size: 4, containerHash: "a", xmlHash: "b", isHybridContainer: false },
      rawXml: "<Invoice/>",
      invoice: {},
      validation: { findings: [] },
    } } as MessageEvent);

    await expect(task.promise).resolves.toMatchObject({ rawXml: "<Invoice/>" });
    worker?.onerror?.();
    worker?.onmessageerror?.();
    task.cancel();
    expect(worker?.terminated).toBe(1);
  });

  it("rejects a failed file read and terminates its worker", async () => {
    const task = startInvoiceIngestion(fileWithRead(async () => { throw new Error("read failed"); }), 7);
    await expect(task.promise).rejects.toMatchObject({ code: "FILE_READ_FAILED" });
    expect(ingestionMock.instances[0]?.terminated).toBe(1);
  });

  it("returns a typed error when worker construction fails", async () => {
    ingestionMock.failConstruction();
    const task = startInvoiceIngestion(fileWithRead(async () => new ArrayBuffer(4)), 7);
    await expect(task.promise).rejects.toMatchObject({ code: "INTERNAL_ENGINE_ERROR" });
  });
});

describe("official-check worker lifecycle", () => {
  it("passes the document base explicitly, independent of the worker URL", () => {
    const task = startKositValidation("<Invoice/>");
    expect(kositMock.instances[0]?.messages).toEqual([
      { xml: "<Invoice/>", baseUrl: new URL("/", document.baseURI).href },
    ]);
    void task.promise.catch(() => undefined);
    task.cancel();
  });

  it("preserves an explicit app-subpath base in the worker message", () => {
    const task = startKositValidation("<Invoice/>", undefined, 30_000, "https://rechnik.de/app/");
    expect(kositMock.instances[0]?.messages).toEqual([
      { xml: "<Invoice/>", baseUrl: "https://rechnik.de/app/" },
    ]);
    void task.promise.catch(() => undefined);
    task.cancel();
  });

  it("ignores progress after cancellation and terminates only once", async () => {
    const progress = vi.fn();
    const task = startKositValidation("<Invoice/>", progress);
    const worker = kositMock.instances[0];
    task.cancel();
    await expect(task.promise).rejects.toMatchObject({ code: "OPERATION_CANCELLED" });

    worker?.onmessage?.({ data: { type: "progress", progress: "schema" } } as MessageEvent);
    worker?.onmessage?.({ data: { type: "result", result } } as MessageEvent);
    worker?.onmessageerror?.();
    expect(progress).not.toHaveBeenCalled();
    expect(worker?.terminated).toBe(1);
  });

  it("handles message deserialization failure exactly once", async () => {
    const task = startKositValidation("<Invoice/>");
    const worker = kositMock.instances[0];
    worker?.onmessageerror?.();
    await expect(task.promise).rejects.toMatchObject({ code: "INTERNAL_ENGINE_ERROR" });
    worker?.onerror?.();
    task.cancel();
    expect(worker?.terminated).toBe(1);
  });

  it("terminates on timeout", async () => {
    vi.useFakeTimers();
    const task = startKositValidation("<Invoice/>");
    const assertion = expect(task.promise).rejects.toMatchObject({ code: "RESOURCE_LIMIT_EXCEEDED" });
    await vi.advanceTimersByTimeAsync(30_001);
    await assertion;
    expect(kositMock.instances[0]?.terminated).toBe(1);
  });

  it("returns a typed error when worker construction fails", async () => {
    kositMock.failConstruction();
    const task = startKositValidation("<Invoice/>");
    await expect(task.promise).rejects.toMatchObject({ code: "INTERNAL_ENGINE_ERROR" });
  });
});
