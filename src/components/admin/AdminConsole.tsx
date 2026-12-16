import { useCallback, useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { slugify, type SeoEntry } from "@/lib/seo-content";
import { categoryLabel, contextLabel, FEEDBACK_CATEGORIES } from "@/lib/feedback";


export default function AdminPage() {
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);
  useEffect(() => {
    if (!session) { setIsAdmin(null); return; }
    supabase.rpc("has_role", { _user_id: session.user.id, _role: "admin" }).then(({ data }) => setIsAdmin(data === true));
  }, [session]);

  if (!session) return <SignIn />;
  if (isAdmin === null) return <p className="text-sm text-muted-foreground">Lädt …</p>;
  if (!isAdmin) return (
    <div className="text-sm">Kein Administrationszugriff für dieses Konto. <Button variant="link" onClick={() => supabase.auth.signOut()}>Abmelden</Button></div>
  );
  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <PageHeader title="Verwaltung" subtitle="Interesse an Tarifen, Besuche, Wissensseiten und anonymes Feedback." />
        <Button variant="outline" size="sm" onClick={() => supabase.auth.signOut()}>Abmelden</Button>
      </div>
      <Tabs defaultValue="stats">
        <TabsList><TabsTrigger value="stats">Kennzahlen</TabsTrigger><TabsTrigger value="content">Wissen & Glossar</TabsTrigger><TabsTrigger value="feedback">Feedback</TabsTrigger></TabsList>
        <TabsContent value="stats"><Stats /></TabsContent>
        <TabsContent value="content"><ContentManager /></TabsContent>
        <TabsContent value="feedback"><FeedbackInbox /></TabsContent>
      </Tabs>
    </div>
  );
}


function SignIn() {
  const [email, setEmail] = useState(""); const [pw, setPw] = useState(""); const [msg, setMsg] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault(); setMsg("");
    const res = await supabase.auth.signInWithPassword({ email, password: pw });
    if (res.error) setMsg("Anmeldung fehlgeschlagen. Bitte E-Mail-Adresse und Passwort prüfen.");
  }
  return (
    <form onSubmit={submit} className="mx-auto max-w-sm space-y-4 rounded-lg border border-border bg-card p-6">
      <h1 className="text-xl font-semibold text-foreground">Verwaltung – Anmelden</h1>
      <p className="text-sm text-muted-foreground">Interner Verwaltungsbereich.</p>
      <div className="space-y-1"><Label htmlFor="em">E-Mail</Label><Input id="em" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      <div className="space-y-1"><Label htmlFor="pw">Passwort</Label><Input id="pw" type="password" autoComplete="current-password" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} /></div>
      {msg && <p className="text-sm text-destructive">{msg}</p>}
      <Button type="submit" className="w-full">Anmelden</Button>
    </form>
  );
}

function Stats() {
  const [interest, setInterest] = useState({ starter: 0, business: 0, last7: 0 });
  const [views, setViews] = useState<{ path: string; view_count: number; last_viewed_at: string }[]>([]);
  useEffect(() => {
    (async () => {
      const since = new Date(Date.now() - 7 * 864e5).toISOString();
      const c = (q: PromiseLike<{ count: number | null }>) => Promise.resolve(q).then((r) => r.count ?? 0);
      const base = () => supabase.from("plan_interests").select("*", { count: "exact", head: true });
      const [starter, business, last7] = await Promise.all([c(base().eq("plan_id", "starter")), c(base().eq("plan_id", "business")), c(base().gte("created_at", since))]);
      setInterest({ starter, business, last7 });
      const { data } = await supabase.from("page_views").select("*").order("view_count", { ascending: false });
      setViews(data ?? []);
    })();
  }, []);
  const total = views.reduce((s, v) => s + Number(v.view_count), 0);
  const cards = [["Interesse Starter", interest.starter], ["Interesse Business", interest.business], ["Interesse letzte 7 Tage", interest.last7], ["Seitenaufrufe gesamt", total]] as const;
  return (
    <div className="space-y-6 pt-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map(([l, v]) => <div key={l} className="rounded-lg border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{l}</p><p className="mt-1 text-2xl font-semibold text-foreground">{v}</p></div>)}
      </div>
      <div className="rounded-lg border border-border bg-card p-4 text-sm">
        <p className="text-muted-foreground">Kunden in bezahlten Tarifen: <strong className="text-foreground">0</strong> – die Buchung ist noch nicht freigeschaltet.</p>
      </div>
      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground"><tr><th className="p-3">Seite</th><th className="p-3">Aufrufe</th><th className="p-3">Zuletzt</th></tr></thead>
          <tbody>{views.map((v) => <tr key={v.path} className="border-t border-border"><td className="p-3 font-mono">{v.path}</td><td className="p-3">{v.view_count}</td><td className="p-3">{new Date(v.last_viewed_at).toLocaleString("de-DE")}</td></tr>)}</tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">Gezählt wird nur der Seitenpfad – ohne Cookies, IP-Adressen oder Personenbezug.</p>
    </div>
  );
}

const empty = { id: "", type: "article" as const, slug: "", title: "", meta_description: "", summary: "", content: "", is_published: false };
type Draft = Omit<SeoEntry, "updated_at" | "meta_description" | "summary" | "type"> & { type: "article" | "glossary"; meta_description: string; summary: string };

function ContentManager() {
  const [items, setItems] = useState<SeoEntry[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const { data } = await supabase.from("seo_content").select("*").order("updated_at", { ascending: false });
    setItems((data ?? []) as SeoEntry[]);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function save(e: FormEvent) {
    e.preventDefault(); if (!draft) return; setErr("");
    const row = { type: draft.type, slug: draft.slug || slugify(draft.title), title: draft.title, meta_description: draft.meta_description || null,
      summary: draft.summary || null, content: draft.content, is_published: draft.is_published, updated_at: new Date().toISOString() };
    const { error } = draft.id ? await supabase.from("seo_content").update(row).eq("id", draft.id) : await supabase.from("seo_content").insert(row);
    if (error) { setErr(error.message); return; }
    setDraft(null); void load();
  }
  async function remove(id: string) {
    if (!confirm("Eintrag endgültig löschen?")) return;
    await supabase.from("seo_content").delete().eq("id", id); void load();
  }

  if (draft) return (
    <form onSubmit={save} className="space-y-4 pt-4">
      <div className="flex gap-2">
        {(["article", "glossary"] as const).map((t) => <Button key={t} type="button" variant={draft.type === t ? "default" : "outline"} size="sm" onClick={() => setDraft({ ...draft, type: t })}>{t === "article" ? "Ratgeber" : "Glossar"}</Button>)}
      </div>
      <div className="space-y-1"><Label htmlFor="t">Titel</Label><Input id="t" required value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value, slug: draft.id ? draft.slug : slugify(e.target.value) })} /></div>
      <div className="space-y-1"><Label htmlFor="s">Adresse</Label><Input id="s" required pattern="[a-z0-9-]+" value={draft.slug} onChange={(e) => setDraft({ ...draft, slug: e.target.value })} /><p className="text-xs text-muted-foreground">/de/wissen/{draft.slug}</p></div>
      <div className="space-y-1"><Label htmlFor="m">Beschreibung für Google ({draft.meta_description.length}/160)</Label><Input id="m" maxLength={160} value={draft.meta_description} onChange={(e) => setDraft({ ...draft, meta_description: e.target.value })} /></div>
      <div className="space-y-1"><Label htmlFor="su">Kurzfassung</Label><Textarea id="su" rows={2} value={draft.summary} onChange={(e) => setDraft({ ...draft, summary: e.target.value })} /></div>
      <div className="space-y-1"><Label htmlFor="c">Inhalt</Label><Textarea id="c" rows={14} value={draft.content} onChange={(e) => setDraft({ ...draft, content: e.target.value })} /><p className="text-xs text-muted-foreground">Absätze mit Leerzeile trennen. „## “ für Zwischenüberschriften, „- “ für Aufzählungen.</p></div>
      <div className="flex items-center gap-2"><Switch id="p" checked={draft.is_published} onCheckedChange={(v) => setDraft({ ...draft, is_published: v })} /><Label htmlFor="p">Veröffentlicht</Label></div>
      {err && <p className="text-sm text-destructive">{err}</p>}
      <div className="flex gap-2"><Button type="submit">Speichern</Button><Button type="button" variant="outline" onClick={() => setDraft(null)}>Abbrechen</Button></div>
    </form>
  );

  return (
    <div className="space-y-4 pt-4">
      <Button onClick={() => setDraft({ ...empty })}>Neuer Eintrag</Button>
      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground"><tr><th className="p-3">Typ</th><th className="p-3">Titel</th><th className="p-3">Status</th><th className="p-3" /></tr></thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id} className="border-t border-border">
                <td className="p-3">{i.type === "article" ? "Ratgeber" : "Glossar"}</td>
                <td className="p-3">{i.title}<div className="text-xs text-muted-foreground">/de/wissen/{i.slug}</div></td>
                <td className="p-3">{i.is_published ? "Veröffentlicht" : "Entwurf"}</td>
                <td className="whitespace-nowrap p-3 text-right">
                  <Button size="sm" variant="ghost" onClick={() => setDraft({ ...i, meta_description: i.meta_description ?? "", summary: i.summary ?? "" })}>Bearbeiten</Button>
                  <Button size="sm" variant="ghost" onClick={() => remove(i.id)}>Löschen</Button>
                </td>
              </tr>
            ))}
            {!items.length && <tr><td colSpan={4} className="p-3 text-muted-foreground">Noch keine Einträge.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

type FeedbackRow = { id: string; category: string; message: string; context_screen: string; created_at: string };
function FeedbackInbox() {
  const [rows, setRows] = useState<FeedbackRow[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("user_feedback").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) { setErr("Feedback konnte nicht geladen werden."); return; }
    setErr(""); setRows(data ?? []);
  }, []);
  useEffect(() => { void load(); }, [load]);
  async function remove(id: string) {
    if (!confirm("Dieses Feedback endgültig löschen?")) return;
    const { error } = await supabase.from("user_feedback").delete().eq("id", id);
    if (error) { setErr("Löschen fehlgeschlagen."); return; }
    setRows((r) => r.filter((x) => x.id !== id));
  }
  const visible = filter === "all" ? rows : rows.filter((r) => r.category === filter);
  const count = (c: string) => rows.filter((r) => r.category === c).length;
  return (
    <div className="space-y-4 pt-4">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={filter === "all" ? "default" : "outline"} onClick={() => setFilter("all")}>Alle ({rows.length})</Button>
        {FEEDBACK_CATEGORIES.map((c) => <Button key={c.value} size="sm" variant={filter === c.value ? "default" : "outline"} onClick={() => setFilter(c.value)}>{c.label} ({count(c.value)})</Button>)}
      </div>
      {err && <p className="text-sm text-destructive">{err}</p>}
      <ul className="space-y-3">
        {visible.map((r) => (
          <li key={r.id} className="rounded-lg border border-border bg-card p-4">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded bg-secondary px-2 py-0.5 font-medium text-secondary-foreground">{categoryLabel(r.category)}</span>
              <span className="rounded bg-muted px-2 py-0.5 text-muted-foreground">{contextLabel(r.context_screen)}</span>
              <span className="text-muted-foreground">{new Date(r.created_at).toLocaleString("de-DE")}</span>
              <Button size="sm" variant="ghost" className="ml-auto" onClick={() => void remove(r.id)}>Löschen</Button>
            </div>
            <p className="mt-2 whitespace-pre-wrap break-words text-sm text-foreground">{r.message}</p>
          </li>
        ))}
        {!visible.length && <li className="text-sm text-muted-foreground">Noch kein Feedback.</li>}
      </ul>
      <p className="text-xs text-muted-foreground">Anonym gespeichert: nur Art, Nachricht, Bereich und Zeitpunkt. Einträge werden nach zwölf Monaten automatisch gelöscht.</p>
    </div>
  );
}
