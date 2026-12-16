import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { saveLogoBlob } from "./logo-db";
import { deleteAllProfiles, emptyStorage, loadProfiles, saveProfiles, STORAGE_KEY, type ProfileStorage } from "./profile-storage";

const party = { name: "Malerbetrieb", contactName: "", street: "Weg 1", postalCode: "60435", city: "Frankfurt", countryCode: "DE" as const, email: "a@b.de", phone: "1", vatId: "DE123456789", taxNumber: "" };
const sample = (): ProfileStorage => ({ ...emptyStorage(), seller: { id: "s", label: "Ich", party, updatedAt: "2026-11-23" } });

describe("profile storage", () => {
  beforeEach(() => localStorage.clear());

  it("writes nothing without consent", () => {
    expect(saveProfiles(sample(), false)).toEqual({ ok: false, reason: "no-consent" });
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
  it("round-trips with consent and deletes", async () => {
    expect(saveProfiles(sample(), true)).toEqual({ ok: true });
    const loaded = loadProfiles();
    expect(loaded.ok && loaded.data.seller?.party.name).toBe("Malerbetrieb");
    expect(await deleteAllProfiles()).toBe(true);
    expect(loadProfiles()).toEqual({ ok: false, reason: "empty" });
  });
  it("rejects corrupt, tampered and future data", () => {
    localStorage.setItem(STORAGE_KEY, "{not json");
    expect(loadProfiles()).toEqual({ ok: false, reason: "corrupt" });
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...sample(), extra: 1 }));
    expect(loadProfiles()).toEqual({ ok: false, reason: "corrupt" });
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...sample(), version: 99 }));
    expect(loadProfiles()).toEqual({ ok: false, reason: "unsupported-version" });
  });
  it("migrates version 1 German profiles without discarding them", () => {
    const { countryCode: _removed, ...legacyParty } = party;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, seller: { id: "s", label: "Ich", party: legacyParty, updatedAt: "2026-11-23" }, customers: [] }));
    const loaded = loadProfiles();
    expect(loaded.ok && loaded.data.version).toBe(3);
    expect(loaded.ok && loaded.data.seller?.party.countryCode).toBe("DE");
  });
  it("refuses invalid data on save", () => {
    const bad = { ...sample(), customers: [{ id: "", label: "", party, updatedAt: "" }] };
    expect(saveProfiles(bad, true)).toEqual({ ok: false, reason: "invalid" });
  });
});

describe("profile storage v3", () => {
  beforeEach(() => localStorage.clear());
  it("migrates v2 profiles and keeps branding", () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 2, seller: { id: "s", label: "Ich", party, updatedAt: "x" }, customers: [] }));
    const loaded = loadProfiles();
    expect(loaded.ok && loaded.data.version).toBe(3);
    const withBrand = { ...sample(), seller: { id: "s", label: "Ich", party, branding: { accentColor: "#123456", girocode: false, hasLogo: true }, updatedAt: "x" } };
    expect(saveProfiles(withBrand, true)).toEqual({ ok: true });
    const again = loadProfiles();
    expect(again.ok && again.data.seller?.branding?.accentColor).toBe("#123456");
  });
  it("rejects invalid accent colour", () => {
    const bad = { ...sample(), seller: { id: "s", label: "Ich", party, branding: { accentColor: "red" }, updatedAt: "x" } };
    expect(saveProfiles(bad, true)).toEqual({ ok: false, reason: "invalid" });
  });

  it("reports success only after the stored logo is really deleted", async () => {
    const jpeg = `data:image/jpeg;base64,${btoa(String.fromCharCode(0xff, 0xd8, 0xff, 0xe0, 1, 2, 3))}`;
    const storedLogo = () => new Promise<unknown>((resolve, reject) => {
      const open = indexedDB.open("erechnungwerk_assets", 1);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const req = open.result.transaction("branding", "readonly").objectStore("branding").get("seller_logo");
        req.onsuccess = () => { open.result.close(); resolve(req.result); };
      };
    });
    expect(await saveLogoBlob(jpeg)).toBe(true);
    expect(await storedLogo()).toBeDefined();
    expect(saveProfiles(sample(), true)).toEqual({ ok: true });
    expect(await deleteAllProfiles()).toBe(true);
    expect(await storedLogo()).toBeUndefined();
    expect(loadProfiles()).toEqual({ ok: false, reason: "empty" });
  });
});
