import { BadgeCheck } from "lucide-react";

const STANDARDS = [
  { name: "XRechnung 3.0.2", note: "Prüfregeln der KoSIT für Behördenrechnungen" },
  { name: "ZUGFeRD 2.5.2 / Factur-X", note: "PDF mit eingebetteten Rechnungsdaten" },
  { name: "Peppol BIS Billing 3.0", note: "Europäischer Standard für Geschäftsrechnungen" },
  { name: "EN 16931", note: "Europäische Norm für E-Rechnungen" },
] as const;

/** Exact standards and rule versions Rechnik checks against; keep in sync with the pinned rule packages. */
export function StandardsBar() {
  return (
    <section aria-labelledby="standards-heading" className="rounded-2xl border border-border bg-muted/40 px-4 py-5 sm:px-6">
      <h2 id="standards-heading" className="text-center text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Technische Prüfung nach den Spezifikationen von KoSIT, FeRD & OpenPeppol
      </h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STANDARDS.map(({ name, note }) => (
          <li key={name} className="flex items-start gap-2.5 rounded-xl bg-card px-3 py-2.5 shadow-[var(--shadow-soft)]">
            <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground">{name}</p>
              <p className="text-xs leading-snug text-muted-foreground">{note}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
