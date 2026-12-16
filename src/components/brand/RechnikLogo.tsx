import { cn } from "@/lib/utils";

interface RechnikLogoProps {
  variant?: "full" | "mark";
  size?: "sm" | "md" | "lg";
  className?: string;
}

const MARK_SIZE = { sm: "h-6 w-6", md: "h-8 w-8", lg: "h-10 w-10" } as const;
const TEXT_SIZE = { sm: "text-base", md: "text-lg", lg: "text-2xl" } as const;

/** Rechnik brand mark: document with precision fold, ruled lines and a verification seal. */
export function RechnikMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden focusable="false">
      <path className="fill-primary" d="M8 2.5h11.2L26 9.3V27a2.5 2.5 0 0 1-2.5 2.5H8A2.5 2.5 0 0 1 5.5 27V5A2.5 2.5 0 0 1 8 2.5Z" />
      <path className="fill-primary-foreground" opacity="0.4" d="M19.2 2.5V7a2.3 2.3 0 0 0 2.3 2.3H26Z" />
      <path className="stroke-primary-foreground" strokeWidth="1.8" strokeLinecap="round" d="M9.8 13.5h8.4M9.8 17.5h5.2" />
      <circle cx="22.5" cy="23.5" r="6.5" className="fill-success stroke-background" strokeWidth="2" />
      <path className="stroke-success-foreground" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" d="m19.6 23.6 2 2 3.8-4" />
    </svg>
  );
}

export function RechnikLogo({ variant = "full", size = "md", className }: RechnikLogoProps) {
  if (variant === "mark") return <RechnikMark className={cn(MARK_SIZE[size], className)} />;
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <RechnikMark className={cn(MARK_SIZE[size], "shrink-0")} />
      <span className={cn("font-semibold tracking-tight text-foreground", TEXT_SIZE[size])}>
        Rech<span className="font-bold text-primary">nik</span>
      </span>
    </span>
  );
}
