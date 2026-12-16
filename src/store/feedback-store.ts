import { create } from "zustand";
import type { FeedbackCategory } from "@/lib/feedback";

type FeedbackState = {
  open: boolean;
  context: string;
  category: FeedbackCategory | "";
  openFeedback: (opts: { context: string; category?: FeedbackCategory }) => void;
  setOpen: (open: boolean) => void;
};

export const useFeedbackStore = create<FeedbackState>((set) => ({
  open: false,
  context: "allgemein",
  category: "",
  openFeedback: ({ context, category }) => set({ open: true, context, category: category ?? "" }),
  setOpen: (open) => set({ open }),
}));
