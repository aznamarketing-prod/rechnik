import { Coffee, ExternalLink } from "lucide-react";
import { KOFI_URL } from "@/lib/open-source";
import { cn } from "@/lib/utils";

/**
 * Voluntary support prompt shown after a finished task. Plain outbound link only:
 * nothing is requested from Ko-fi before the visitor clicks.
 */
export function CoffeeTipCard({ title = "Hat Rechnik Ihnen Zeit gespart?", className }: { title?: string; className?: string }) {
  return (
    <aside aria-label="Rechnik freiwillig unterstützen" className={cn("grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-3 rounded-lg border border-border bg-card p-4 text-sm sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center", className)}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary"><Coffee className="h-4 w-4" aria-hidden /></span>
      <div className="min-w-0">
        <p className="font-medium text-foreground">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">Rechnik ist kostenlos und werbefrei. Ein Kaffee auf Ko-fi ist freiwillig und ohne Gegenleistung – alle Funktionen bleiben für alle gleich.</p>
      </div>
      <a href={KOFI_URL} target="_blank" rel="noopener noreferrer" className="col-span-2 inline-flex min-h-9 items-center justify-center gap-2 rounded-md border border-primary/40 bg-primary/5 px-3 py-2 text-xs font-medium text-primary transition-colors hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:col-span-1">
        <Coffee className="h-4 w-4 shrink-0" aria-hidden /> Kaffee spendieren (Ko-fi) <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
      </a>
    </aside>
  );
}
