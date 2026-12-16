import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createInitialGeneratorDraft } from "@/lib/generator/model";
import { loadProfiles, STORAGE_KEY } from "@/lib/storage/profile-storage";
import { ProfileManager } from "./ProfileManager";

describe("ProfileManager", () => {
  beforeEach(() => localStorage.clear());

  it("requires opt-in, saves and reloads profiles, and deletes them after confirmation", async () => {
    const draft = createInitialGeneratorDraft();
    draft.seller = { ...draft.seller, name: "Malerbetrieb Beispiel" };
    draft.buyer = { ...draft.buyer, name: "Kunde Beispiel" };
    draft.iban = "DE89370400440532013000";
    const onLoadSeller = vi.fn();
    const onLoadCustomer = vi.fn();
    render(<ProfileManager draft={draft} onLoadSeller={onLoadSeller} onLoadCustomer={onLoadCustomer} />);

    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.queryByRole("button", { name: "Meine Firmendaten speichern" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch"));
    fireEvent.click(screen.getByRole("button", { name: "Meine Firmendaten speichern" }));
    fireEvent.click(screen.getByRole("button", { name: "Aktuellen Kunden speichern" }));

    const stored = loadProfiles();
    expect(stored.ok && stored.data.seller?.party.name).toBe("Malerbetrieb Beispiel");
    expect(stored.ok && stored.data.customers).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Firmendaten laden" }));
    await waitFor(() => expect(onLoadSeller).toHaveBeenCalledWith(expect.objectContaining({ name: "Malerbetrieb Beispiel" }), "DE89370400440532013000", { accentColor: "", girocode: true, logo: "" }));

    const customerId = stored.ok ? stored.data.customers[0]?.id : undefined;
    expect(customerId).toBeDefined();
    fireEvent.change(screen.getByLabelText("Gespeicherten Kunden in das Formular laden"), { target: { value: customerId } });
    expect(onLoadCustomer).toHaveBeenCalledWith(expect.objectContaining({ name: "Kunde Beispiel" }));

    fireEvent.click(screen.getByRole("button", { name: "Alle gespeicherten Vorlagen löschen" }));
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Endgültig löschen" }));
    await waitFor(() => expect(localStorage.getItem(STORAGE_KEY)).toBeNull());
  });
});
