import { beforeEach, describe, expect, it } from "vitest";
import { useGeneratorStore, useViewerStore } from "@/store/invoice-store";
import type { IngestedFileInfo } from "@/lib/file-ingestion";
import type { KositResult } from "@/types/invoice";

const kositResult: KositResult = {
  status: "completed",
  accepted: true,
  configurationVersion: "v2026-08-31",
  specification: "XRechnung 3.0.2",
  checkedAt: "2026-11-23T00:00:00.000Z",
  durationMs: 1,
  manifestSha256: "abc",
  findings: [],
};

const fileInfo = (name: string): IngestedFileInfo => ({
  name,
  size: 10,
  containerHash: `${name}-container`,
  xmlHash: `${name}-xml`,
  isHybridContainer: false,
});

describe("viewer upload jobs", () => {
  beforeEach(() => useViewerStore.getState().reset());

  it("ignores a slow earlier upload after a newer upload starts", () => {
    const first = useViewerStore.getState().startJob();
    const second = useViewerStore.getState().startJob();

    useViewerStore.getState().completeJob(second, { fileInfo: fileInfo("new"), rawXml: "<Invoice>new</Invoice>" });
    useViewerStore.getState().completeJob(first, { fileInfo: fileInfo("old"), rawXml: "<Invoice>old</Invoice>" });

    expect(useViewerStore.getState().fileInfo?.name).toBe("new");
    expect(useViewerStore.getState().rawXml).toBe("<Invoice>new</Invoice>");
  });

  it("ignores an earlier failure after the newer upload succeeds", () => {
    const first = useViewerStore.getState().startJob();
    const second = useViewerStore.getState().startJob();
    useViewerStore.getState().completeJob(second, { fileInfo: fileInfo("new"), rawXml: "<Invoice/>" });
    useViewerStore.getState().failJob(first, { code: "INVALID_CONTAINER", message: "old failure" });

    expect(useViewerStore.getState().error).toBeNull();
    expect(useViewerStore.getState().fileInfo?.name).toBe("new");
  });

  it("invalidates a pending upload when the viewer is reset", () => {
    const pending = useViewerStore.getState().startJob();
    useViewerStore.getState().reset();
    useViewerStore.getState().completeJob(pending, { fileInfo: fileInfo("stale"), rawXml: "<Invoice/>" });

    expect(useViewerStore.getState().fileInfo).toBeNull();
    expect(useViewerStore.getState().rawXml).toBeNull();
  });

  it("clears active worker flags on cancellation and ignores late completion", () => {
    const job = useViewerStore.getState().startJob();
    expect(useViewerStore.getState().activeWorker).toBe("ingestion");
    useViewerStore.getState().cancelJob();
    useViewerStore.getState().completeJob(job, { fileInfo: fileInfo("late"), rawXml: "<Invoice/>" });
    expect(useViewerStore.getState().isProcessing).toBe(false);
    expect(useViewerStore.getState().activeWorker).toBeNull();
    expect(useViewerStore.getState().fileInfo).toBeNull();
  });

  it("stores a typed official-check failure and clears its running flag", () => {
    const job = useViewerStore.getState().startJob();
    useViewerStore.getState().completeJob(job, { fileInfo: fileInfo("invoice"), rawXml: "<Invoice/>" });
    useViewerStore.getState().startKosit(job);
    useViewerStore.getState().failKosit(job, { code: "RESOURCE_LIMIT_EXCEEDED", message: "timeout" });
    expect(useViewerStore.getState().kositRunning).toBe(false);
    expect(useViewerStore.getState().activeWorker).toBeNull();
    expect(useViewerStore.getState().kositError).toEqual({ code: "RESOURCE_LIMIT_EXCEEDED", message: "timeout" });
  });

  it("ignores a KoSIT result belonging to an earlier invoice", () => {
    const first = useViewerStore.getState().startJob();
    useViewerStore.getState().completeJob(first, { fileInfo: fileInfo("old"), rawXml: "<Invoice/>" });
    useViewerStore.getState().startKosit(first);
    const second = useViewerStore.getState().startJob();
    useViewerStore.getState().completeJob(second, { fileInfo: fileInfo("new"), rawXml: "<Invoice>new</Invoice>" });
    useViewerStore.getState().completeKosit(first, kositResult);

    expect(useViewerStore.getState().kosit).toBeNull();
    expect(useViewerStore.getState().kositRunning).toBe(false);
    expect(useViewerStore.getState().fileInfo?.name).toBe("new");
  });
});

describe("generator draft revisions", () => {
  it("increments monotonically for every draft mutation but not navigation", () => {
    const initial = useGeneratorStore.getState().revision;
    useGeneratorStore.getState().setStep(3);
    expect(useGeneratorStore.getState().revision).toBe(initial);

    useGeneratorStore.getState().updateDraft({ invoiceNumber: "RE-1" });
    expect(useGeneratorStore.getState().revision).toBe(initial + 1);
    useGeneratorStore.getState().updateParty("seller", { city: "Frankfurt" });
    expect(useGeneratorStore.getState().revision).toBe(initial + 2);
    useGeneratorStore.getState().updateLine(0, { description: "Beratung" });
    expect(useGeneratorStore.getState().revision).toBe(initial + 3);
    useGeneratorStore.getState().addLine();
    expect(useGeneratorStore.getState().revision).toBe(initial + 4);
    useGeneratorStore.getState().removeLine(1);
    expect(useGeneratorStore.getState().revision).toBe(initial + 5);
    useGeneratorStore.getState().resetDraft();
    expect(useGeneratorStore.getState().revision).toBe(initial + 6);
    expect(useGeneratorStore.getState().step).toBe(0);
  });

  it("applies standard rates to all lines and removes overrides for exemption scenarios", () => {
    useGeneratorStore.getState().resetDraft();
    useGeneratorStore.getState().addLine();
    useGeneratorStore.getState().setTaxMode("reduced7");
    expect(useGeneratorStore.getState().draft.lines.every((line) => line.taxRate === 7)).toBe(true);
    useGeneratorStore.getState().updateLine(0, { taxRate: 19 });
    expect(useGeneratorStore.getState().draft.lines.map((line) => line.taxRate)).toEqual([19, 7]);
    useGeneratorStore.getState().setTaxMode("smallBusiness");
    expect(useGeneratorStore.getState().draft.lines.every((line) => line.taxRate === undefined)).toBe(true);
  });
});
