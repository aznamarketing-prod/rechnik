import { create } from "zustand";
import { createInitialGeneratorDraft, type GeneratorDraft, type GeneratorLine, type GeneratorParty } from "@/lib/generator/model";

export const WIZARD_STEPS = ["Rechnung & Parteien", "Positionen", "Steuer & Hinweise", "Zahlung", "Prüfung & Export"] as const;

interface GeneratorState {
  step: number;
  revision: number;
  draft: GeneratorDraft;
  setStep: (step: number) => void;
  updateDraft: (patch: Partial<Omit<GeneratorDraft, "seller" | "buyer" | "lines">>) => void;
  updateParty: (party: "seller" | "buyer", patch: Partial<GeneratorParty>) => void;
  updateLine: (index: number, patch: Partial<GeneratorLine>) => void;
  setTaxMode: (mode: GeneratorDraft["taxMode"]) => void;
  addLine: () => void;
  removeLine: (index: number) => void;
  resetDraft: () => void;
}

export const useGeneratorStore = create<GeneratorState>((set) => ({
  step: 0,
  revision: 0,
  draft: createInitialGeneratorDraft(),
  setStep: (step) => set({ step: Math.max(0, Math.min(WIZARD_STEPS.length - 1, step)) }),
  updateDraft: (patch) => set((state) => ({ revision: state.revision + 1, draft: { ...state.draft, ...patch } })),
  updateParty: (party, patch) => set((state) => ({ revision: state.revision + 1, draft: { ...state.draft, [party]: { ...state.draft[party], ...patch } } })),
  updateLine: (index, patch) => set((state) => ({
    revision: state.revision + 1,
    draft: { ...state.draft, lines: state.draft.lines.map((line, lineIndex) => lineIndex === index ? { ...line, ...patch } : line) },
  })),
  setTaxMode: (mode) => set((state) => ({
    revision: state.revision + 1,
    draft: {
      ...state.draft,
      taxMode: mode,
      lines: state.draft.lines.map((line) => {
        if (mode === "standard19" || mode === "reduced7") return { ...line, taxRate: mode === "reduced7" ? 7 as const : 19 as const };
        const { taxRate: _ignored, ...withoutRate } = line;
        return withoutRate;
      }),
    },
  })),
  addLine: () => set((state) => {
    const nextId = Math.max(0, ...state.draft.lines.map((line) => Number(line.id) || 0)) + 1;
    const taxed = state.draft.taxMode === "standard19" || state.draft.taxMode === "reduced7";
    return { revision: state.revision + 1, draft: { ...state.draft, lines: [...state.draft.lines, { id: String(nextId), description: "", quantity: 1, unitCode: "H87", unitNetPrice: 0, ...(taxed ? { taxRate: state.draft.taxMode === "reduced7" ? 7 as const : 19 as const } : {}) }] } };
  }),
  removeLine: (index) => set((state) => ({
    revision: state.revision + 1,
    draft: { ...state.draft, lines: state.draft.lines.length > 1 ? state.draft.lines.filter((_, lineIndex) => lineIndex !== index) : state.draft.lines },
  })),
  resetDraft: () => set((state) => ({ step: 0, revision: state.revision + 1, draft: createInitialGeneratorDraft() })),
}));
