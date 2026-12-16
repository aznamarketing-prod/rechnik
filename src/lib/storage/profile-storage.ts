import { z } from "zod";
import "@/lib/zod-jitless";
import { EU_COUNTRY_CODES } from "@/lib/generator/model";

/** Opt-in, unencrypted browser storage for seller/customer profiles (§ 25 TDDDG:
 *  nothing is read or written by the UI until the user explicitly consents). */
export const STORAGE_KEY = "erechnungwerk.profiles";
export const STORAGE_VERSION = 3;

const partySchema = z.object({
  name: z.string().max(300),
  contactName: z.string().max(300),
  street: z.string().max(300),
  postalCode: z.string().max(20),
  city: z.string().max(200),
  countryCode: z.enum(EU_COUNTRY_CODES),
  email: z.string().max(320),
  phone: z.string().max(50),
  vatId: z.string().max(40),
  taxNumber: z.string().max(40),
}).strict();

const profileSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().min(1).max(120),
  party: partySchema,
  iban: z.string().max(42).optional(),
  branding: z.object({
    accentColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
    girocode: z.boolean().optional(),
    hasLogo: z.boolean().optional(),
  }).strict().optional(),
  updatedAt: z.string().max(40),
}).strict();

export const storageSchema = z.object({
  version: z.literal(STORAGE_VERSION),
  seller: profileSchema.nullable(),
  customers: z.array(profileSchema).max(200),
}).strict();

export type StoredProfile = z.infer<typeof profileSchema>;
export type ProfileStorage = z.infer<typeof storageSchema>;

export type LoadResult =
  | { ok: true; data: ProfileStorage }
  | { ok: false; reason: "empty" | "unavailable" | "corrupt" | "unsupported-version" };
export type SaveResult =
  | { ok: true }
  | { ok: false; reason: "no-consent" | "unavailable" | "quota" | "invalid" };

export const emptyStorage = (): ProfileStorage => ({ version: STORAGE_VERSION, seller: null, customers: [] });

function getStorage(storage?: Storage): Storage | null {
  try {
    return storage ?? (typeof window !== "undefined" ? window.localStorage : null);
  } catch {
    return null;
  }
}

/** Version 1 had no country field. Existing German profiles migrate explicitly to DE;
 *  unknown newer versions are refused rather than guessed. */
function migrate(raw: unknown): unknown {
  if (typeof raw === "object" && raw !== null && "version" in raw && raw.version === 2) return { ...raw, version: STORAGE_VERSION };
  if (typeof raw !== "object" || raw === null || !("version" in raw) || raw.version !== 1) return raw;
  const container = raw as { seller?: unknown; customers?: unknown };
  const migrateProfile = (profile: unknown): unknown => {
    if (typeof profile !== "object" || profile === null || !("party" in profile)) return profile;
    const party = profile.party;
    if (typeof party !== "object" || party === null) return profile;
    return { ...profile, party: { ...party, countryCode: "countryCode" in party ? party.countryCode : "DE" } };
  };
  return {
    ...raw,
    version: STORAGE_VERSION,
    seller: migrateProfile(container.seller),
    customers: Array.isArray(container.customers) ? container.customers.map(migrateProfile) : container.customers,
  };
}

export function loadProfiles(storage?: Storage): LoadResult {
  const target = getStorage(storage);
  if (!target) return { ok: false, reason: "unavailable" };
  let text: string | null;
  try { text = target.getItem(STORAGE_KEY); } catch { return { ok: false, reason: "unavailable" }; }
  if (text === null) return { ok: false, reason: "empty" };
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return { ok: false, reason: "corrupt" }; }
  const version = typeof raw === "object" && raw !== null ? (raw as { version?: unknown }).version : undefined;
  if (typeof version === "number" && version > STORAGE_VERSION) return { ok: false, reason: "unsupported-version" };
  const parsed = storageSchema.safeParse(migrate(raw));
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, reason: "corrupt" };
}

export function saveProfiles(data: ProfileStorage, consent: boolean, storage?: Storage): SaveResult {
  if (!consent) return { ok: false, reason: "no-consent" };
  const parsed = storageSchema.safeParse(data);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const target = getStorage(storage);
  if (!target) return { ok: false, reason: "unavailable" };
  try {
    target.setItem(STORAGE_KEY, JSON.stringify(parsed.data));
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: error instanceof DOMException && /quota/i.test(error.name) ? "quota" : "unavailable" };
  }
}

/** Deletes profiles and the stored logo; true only when both are confirmed gone. */
export async function deleteAllProfiles(storage?: Storage): Promise<boolean> {
  const target = getStorage(storage);
  let logoOk: boolean;
  try {
    const { deleteLogoBlob } = await import("./logo-db");
    logoOk = await deleteLogoBlob();
  } catch { logoOk = false; }
  if (!target) return false;
  let storageOk = true;
  try { target.removeItem(STORAGE_KEY); } catch { storageOk = false; }
  return storageOk && logoOk;
}
