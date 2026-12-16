import { PageHeader } from "@/components/layout/AppShell";

export type LegalSection = { h: string; p: string[] };

export function LegalPage({ title, subtitle, sections }: { title: string; subtitle: string; sections: LegalSection[] }) {
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={title} subtitle={subtitle} />
      <div className="space-y-6">
        {sections.map((s) => (
          <section key={s.h} className="rounded-lg border border-border bg-card p-5">
            <h2 className="text-base font-semibold text-foreground">{s.h}</h2>
            {s.p.map((t, i) => (
              <p key={i} className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{t}</p>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
}
