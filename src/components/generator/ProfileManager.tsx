import { useId, useRef, useState } from "react";
import { Lock, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { GeneratorDraft, GeneratorParty } from "@/lib/generator/model";
import { deleteLogoBlob, loadLogoBlob, saveLogoBlob } from "@/lib/storage/logo-db";
import { deleteAllProfiles, emptyStorage, loadProfiles, saveProfiles, type ProfileStorage, type SaveResult } from "@/lib/storage/profile-storage";

interface ProfileManagerProps {
  draft: GeneratorDraft;
  /** Always receives the complete seller state (IBAN and branding), so nothing from a previously loaded seller survives. */
  onLoadSeller: (party: GeneratorParty, iban: string, branding: { accentColor: string; girocode: boolean; logo: string }) => void;
  onLoadCustomer: (party: GeneratorParty) => void;
}

const saveError = (reason: Extract<SaveResult, { ok: false }>["reason"]) => ({
  "no-consent": "Bitte aktivieren Sie zuerst die lokale Speicherung.",
  unavailable: "Der Browserspeicher ist nicht verfügbar.",
  quota: "Der Browserspeicher ist voll. Bitte bereinigen Sie ihn.",
  invalid: "Die Profildaten konnten nicht gespeichert werden.",
}[reason]);

export function ProfileManager({ draft, onLoadSeller, onLoadCustomer }: ProfileManagerProps) {
  const switchId = useId();
  const [consent, setConsent] = useState(false);
  const [profiles, setProfiles] = useState<ProfileStorage>(emptyStorage);
  const [message, setMessage] = useState("Es wird nichts gespeichert, solange die Funktion ausgeschaltet ist.");
  const [selectedCustomer, setSelectedCustomer] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const loadSeq = useRef(0);

  const changeConsent = (enabled: boolean) => {
    setConsent(enabled);
    setConfirmDelete(false);
    if (!enabled) {
      setMessage("Lokale Speicherung ausgeschaltet. Bereits gespeicherte Daten bleiben bis zum Löschen erhalten.");
      return;
    }
    const result = loadProfiles();
    if (result.ok) {
      setProfiles(result.data);
      setMessage("Gespeicherte Vorlagen wurden geladen.");
    } else {
      setProfiles(emptyStorage());
      setMessage(result.reason === "empty" ? "Noch keine Vorlagen gespeichert." : result.reason === "unsupported-version" ? "Die Vorlagen stammen aus einer neueren Version und wurden nicht geladen." : result.reason === "corrupt" ? "Die gespeicherten Vorlagen sind beschädigt und wurden nicht geladen." : "Der Browserspeicher ist nicht verfügbar.");
    }
  };

  const persist = (next: ProfileStorage, success: string): boolean => {
    const result = saveProfiles(next, consent);
    if (result.ok) {
      setProfiles(next);
      setMessage(success);
      return true;
    }
    setMessage(saveError(result.reason));
    return false;
  };

  const saveSeller = () => {
    if (!draft.seller.name.trim()) { setMessage("Bitte geben Sie zuerst den Namen Ihres Unternehmens ein."); return; }
    const now = new Date().toISOString();
    const saved = persist({
      ...profiles,
      seller: { id: "default-seller", label: draft.seller.name.trim(), party: { ...draft.seller }, iban: draft.iban, branding: { ...(/^#[0-9A-Fa-f]{6}$/.test(draft.accentColor) ? { accentColor: draft.accentColor } : {}), girocode: draft.girocode, hasLogo: Boolean(draft.logo) }, updatedAt: now },
    }, "Firmendaten, IBAN und Gestaltung wurden als Vorlage gespeichert.");
    if (!saved) return;
    if (draft.logo) void saveLogoBlob(draft.logo).then((ok) => { if (!ok) setMessage("Firmendaten gespeichert, das Logo konnte jedoch nicht gespeichert werden."); });
    else void deleteLogoBlob().then((ok) => { if (!ok) setMessage("Firmendaten gespeichert, das alte Logo konnte jedoch nicht entfernt werden."); });
  };

  const loadSeller = async () => {
    const seller = profiles.seller;
    if (!seller) return;
    const request = ++loadSeq.current;
    const b = seller.branding;
    const logo = b?.hasLogo ? await loadLogoBlob() : null;
    if (request !== loadSeq.current) return; // a newer load already started
    onLoadSeller(seller.party, seller.iban ?? "", { accentColor: b?.accentColor ?? "", girocode: b?.girocode ?? true, logo: logo ?? "" });
    setMessage(b?.hasLogo && !logo ? "Firmendaten übernommen. Das gespeicherte Logo konnte nicht geladen werden." : "Firmendaten wurden in das Formular übernommen.");
  };

  const saveCustomer = () => {
    if (!draft.buyer.name.trim()) { setMessage("Bitte geben Sie zuerst den Namen des Kunden ein."); return; }
    if (profiles.customers.length >= 200) { setMessage("Es sind bereits 200 Kundenprofile gespeichert."); return; }
    const id = `customer-${globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
    persist({
      ...profiles,
      customers: [...profiles.customers, { id, label: draft.buyer.name.trim(), party: { ...draft.buyer }, updatedAt: new Date().toISOString() }],
    }, "Kundenprofil wurde gespeichert.");
  };

  const removeAll = async () => {
    loadSeq.current += 1;
    const ok = await deleteAllProfiles();
    setConfirmDelete(false);
    if (ok) {
      setProfiles(emptyStorage());
      setSelectedCustomer("");
      setMessage("Alle lokal gespeicherten Vorlagen wurden gelöscht.");
    } else setMessage("Die Vorlagen konnten nicht vollständig gelöscht werden. Bitte versuchen Sie es erneut.");
  };

  return (
    <section className="rounded-lg border border-border bg-muted/40 p-4" aria-labelledby="profile-manager-title">
      <div className="flex items-start gap-3">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <h3 id="profile-manager-title" className="text-sm font-semibold text-foreground">Lokale Vorlagenspeicherung</h3>
          <div className="mt-3 flex items-center gap-3">
            <Switch id={switchId} checked={consent} onCheckedChange={changeConsent} />
            <Label htmlFor={switchId} className="cursor-pointer text-sm font-normal">Firmen-, Kunden- und Bankdaten in diesem Browser merken</Label>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">Nur mit Ihrer Zustimmung: Die Daten bleiben ohne Passwortschutz in Ihrem Browser auf diesem Gerät und werden nicht ins Internet übertragen. Solange die Funktion aus ist, wird nichts gespeichert. Bitte nur auf Ihren eigenen Geräten nutzen.</p>
        </div>
      </div>
      {consent && <div className="mt-4 border-t border-border pt-4">
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={saveSeller}>Meine Firmendaten speichern</Button>
          <Button type="button" variant="outline" size="sm" disabled={!profiles.seller} onClick={() => { void loadSeller(); }}>Firmendaten laden</Button>
          <Button type="button" variant="outline" size="sm" onClick={saveCustomer}>Aktuellen Kunden speichern</Button>
        </div>
        {profiles.customers.length > 0 && <div className="mt-3">
          <Label htmlFor="stored-customer">Gespeicherten Kunden in das Formular laden</Label>
          <select id="stored-customer" value={selectedCustomer} onChange={(event) => {
            const id = event.target.value;
            setSelectedCustomer(id);
            const customer = profiles.customers.find((profile) => profile.id === id);
            if (customer) { onLoadCustomer(customer.party); setMessage(`Kundenprofil „${customer.label}“ wurde übernommen.`); }
          }} className="mt-1.5 h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground">
            <option value="">Kundenprofil auswählen …</option>
            {profiles.customers.map((customer) => <option key={customer.id} value={customer.id}>{customer.label}</option>)}
          </select>
        </div>}
        <div className="mt-4">
          {!confirmDelete ? <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmDelete(true)}><Trash2 /> Alle gespeicherten Vorlagen löschen</Button> : <div className="flex flex-wrap items-center gap-2 rounded-md bg-destructive/10 p-2">
            <span className="px-1 text-xs text-destructive">Alle lokalen Vorlagen endgültig entfernen?</span>
            <Button type="button" variant="destructive" size="sm" onClick={() => { void removeAll(); }}>Endgültig löschen</Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>Abbrechen</Button>
          </div>}
        </div>
      </div>}
      <p className="mt-3 text-xs text-muted-foreground" role="status">{message}</p>
    </section>
  );
}
