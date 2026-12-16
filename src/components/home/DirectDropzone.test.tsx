import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DirectDropzone } from "./DirectDropzone";
import { useViewerStore } from "@/store/invoice-store";

const mocks = vi.hoisted(() => ({ load: vi.fn(), navigate: vi.fn(), cancel: vi.fn(), start: vi.fn(), warm: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => mocks.navigate }));
vi.mock("@/lib/ingestion/preload-ingestion", () => ({ preloadIngestion: mocks.load, warmIngestion: mocks.warm }));

function deferredEngine() {
  let resolve: (module: { startInvoiceIngestion: typeof mocks.start }) => void = () => undefined;
  const promise = new Promise<{ startInvoiceIngestion: typeof mocks.start }>((done) => { resolve = done; });
  mocks.load.mockReturnValue(promise);
  return () => resolve({ startInvoiceIngestion: mocks.start });
}

describe("homepage deferred file processing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useViewerStore.getState().reset();
    mocks.start.mockReturnValue({ promise: new Promise(() => undefined), cancel: mocks.cancel });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });
  it("does not preload on idle but warms the engine on touch or focus intent", () => {
    vi.useFakeTimers();
    const { getByRole } = render(<DirectDropzone />);
    act(() => { vi.runAllTimers(); });
    expect(mocks.warm).not.toHaveBeenCalled();
    const dropzone = getByRole("button", { name: "Rechnungsdatei auswählen oder hierher ziehen" });
    fireEvent.touchStart(dropzone);
    fireEvent.focus(dropzone);
    expect(mocks.warm).toHaveBeenCalledTimes(2);
    expect(mocks.load).not.toHaveBeenCalled();
  });
  it("only starts the newest file when multiple selections await the engine", async () => {
    const resolve = deferredEngine();
    const { container } = render(<DirectDropzone />);
    const input = container.querySelector("input");
    if (!input) throw new Error("Missing file input");
    const first = new File(["<a/>"], "first.xml");
    const second = new File(["<b/>"], "second.xml");
    fireEvent.change(input, { target: { files: [first] } });
    fireEvent.change(input, { target: { files: [second] } });
    const jobId = useViewerStore.getState().currentJobId;
    await act(async () => { resolve(); });
    expect(mocks.start).toHaveBeenCalledTimes(1);
    expect(mocks.start).toHaveBeenCalledWith(second, jobId);
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
  it("does not start a worker or navigate after leaving during module loading", async () => {
    const resolve = deferredEngine();
    const { container, unmount } = render(<DirectDropzone />);
    const input = container.querySelector("input");
    if (!input) throw new Error("Missing file input");
    fireEvent.change(input, { target: { files: [new File(["<a/>"], "invoice.xml")] } });
    unmount();
    await act(async () => { resolve(); });
    expect(mocks.start).not.toHaveBeenCalled();
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(useViewerStore.getState().isProcessing).toBe(false);
  });
  it("ends the pending job and shows the viewer error if engine loading fails", async () => {
    mocks.load.mockRejectedValue(new Error("offline"));
    const { container } = render(<DirectDropzone />);
    const input = container.querySelector("input");
    if (!input) throw new Error("Missing file input");
    await act(async () => {
      fireEvent.change(input, { target: { files: [new File(["<a/>"], "invoice.xml")] } });
    });
    expect(useViewerStore.getState().isProcessing).toBe(false);
    expect(useViewerStore.getState().error).not.toBeNull();
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/de/pruefen" });
  });
});