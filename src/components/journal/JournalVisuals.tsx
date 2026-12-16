/** Decorative journal illustrations. Colors come from design tokens only. */
type ArtProps = { className?: string };

const Doc = ({ x, y, w = 34, h = 44 }: { x: number; y: number; w?: number; h?: number }) => (
  <g>
    <path d={`M${x} ${y + 4}a4 4 0 0 1 4-4h${w - 14}l10 10v${h - 10}a4 4 0 0 1-4 4h-${w - 4}a4 4 0 0 1-4-4z`} className="fill-card stroke-border" strokeWidth="1.5" />
    <path d={`M${x + w - 10} ${y}v6a4 4 0 0 0 4 4h6`} className="fill-muted stroke-border" strokeWidth="1.5" />
    <rect x={x + 6} y={y + 16} width={w - 16} height="3" rx="1.5" className="fill-primary/70" />
    <rect x={x + 6} y={y + 24} width={w - 12} height="3" rx="1.5" className="fill-muted-foreground/30" />
    <rect x={x + 6} y={y + 31} width={w - 18} height="3" rx="1.5" className="fill-muted-foreground/30" />
  </g>
);

const Check = ({ cx, cy, r = 9 }: { cx: number; cy: number; r?: number }) => (
  <g>
    <circle cx={cx} cy={cy} r={r} className="fill-success" />
    <path d={`M${cx - r * 0.42} ${cy}l${r * 0.3} ${r * 0.32} ${r * 0.55}-${r * 0.62}`} className="stroke-success-foreground" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </g>
);

export function StepCreateArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 120 72" className={className} aria-hidden="true">
      <rect x="10" y="60" width="100" height="4" rx="2" className="fill-muted" />
      <Doc x={42} y={8} />
      <Check cx={76} cy={50} />
      <path d="M20 30h12M24 24l8 6-8 6" className="stroke-primary/40" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function StepCollectArt({ className }: ArtProps) {
  const folders = [{ x: 14, label: "Sep" }, { x: 46, label: "Okt" }, { x: 78, label: "Nov" }];
  return (
    <svg viewBox="0 0 120 72" className={className} aria-hidden="true">
      {folders.map(({ x, label }, index) => {
        const active = index === 2;
        return (
          <g key={label}>
            <path d={`M${x} ${32}a3 3 0 0 1 3-3h8l3 4h11a3 3 0 0 1 3 3v22a3 3 0 0 1-3 3h-22a3 3 0 0 1-3-3z`} className={active ? "fill-primary/15 stroke-primary" : "fill-muted stroke-border"} strokeWidth="1.5" />
            <text x={x + 14} y={52} textAnchor="middle" fontSize="8" fontWeight="600" className={active ? "fill-primary" : "fill-muted-foreground"}>{label}</text>
          </g>
        );
      })}
      <rect x="86" y="4" width="18" height="22" rx="2.5" className="fill-card stroke-border" strokeWidth="1.5" />
      <rect x="90" y="11" width="10" height="2.5" rx="1.25" className="fill-primary/70" />
      <rect x="90" y="16" width="8" height="2.5" rx="1.25" className="fill-muted-foreground/30" />
      <path d="M95 27v3" className="stroke-primary" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="1.5 2" />
    </svg>
  );
}

export function StepBundleArt({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 120 72" className={className} aria-hidden="true">
      <rect x="10" y="64" width="100" height="4" rx="2" className="fill-muted" />
      <path d="M38 26l22-12 22 12v26a4 4 0 0 1-4 4H42a4 4 0 0 1-4-4z" className="fill-primary/10 stroke-primary" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M38 26l22 10 22-10M60 36v20" className="stroke-primary/60" strokeWidth="1.5" fill="none" />
      <rect x="55" y="38" width="10" height="5" rx="1" className="fill-primary" />
      <text x="60" y="52" textAnchor="middle" fontSize="7" fontWeight="700" className="fill-primary">ZIP</text>
      <Check cx={82} cy={54} r={8} />
    </svg>
  );
}

export function BelegpaketPreviewGraphic({ className }: ArtProps) {
  const files = [
    { y: 52, name: "2026-11_RE-42_Kunde.pdf", tag: "PDF", tone: "fill-destructive/15", text: "fill-destructive" },
    { y: 76, name: "2026-11_RE-43_Kunde.xml", tag: "XML", tone: "fill-primary/15", text: "fill-primary" },
    { y: 100, name: "Rechnungsjournal_2026-11.csv", tag: "CSV", tone: "fill-success/15", text: "fill-success" },
    { y: 124, name: "LIESMICH_Steuerberater.txt", tag: "TXT", tone: "fill-muted", text: "fill-muted-foreground" },
  ];
  return (
    <svg viewBox="0 0 280 150" className={className} role="img" aria-label="Beispielinhalt eines Belegpakets: Rechnungsdateien, Übersichtstabelle und Kurzinfo">
      <rect x="4" y="4" width="272" height="142" rx="12" className="fill-card stroke-border" strokeWidth="1.5" />
      <path d="M4 16a12 12 0 0 1 12-12h248a12 12 0 0 1 12 12v12H4z" className="fill-muted" />
      <text x="18" y="21" fontSize="10" fontWeight="700" className="fill-foreground">Rechnik_Belegpaket_2026-11.zip</text>
      {files.map(({ y, name, tag, tone, text }) => (
        <g key={name}>
          <rect x="16" y={y - 13} width="30" height="18" rx="4" className={tone} />
          <text x="31" y={y} textAnchor="middle" fontSize="8" fontWeight="700" className={text}>{tag}</text>
          <text x="56" y={y} fontSize="10" className="fill-foreground">{name}</text>
        </g>
      ))}
    </svg>
  );
}

export function JournalEmptyGraphic({ className }: ArtProps) {
  return (
    <svg viewBox="0 0 160 100" className={className} aria-hidden="true">
      <ellipse cx="80" cy="88" rx="56" ry="6" className="fill-muted" />
      <path d="M36 40a4 4 0 0 1 4-4h22l6 8h52a4 4 0 0 1 4 4v34a4 4 0 0 1-4 4H40a4 4 0 0 1-4-4z" className="fill-primary/10 stroke-primary/50" strokeWidth="1.5" />
      <g transform="rotate(-8 74 30)"><Doc x={60} y={8} w={30} h={38} /></g>
      <path d="M112 18l3 6 6 1-4.5 4 1 6-5.5-3-5.5 3 1-6-4.5-4 6-1z" className="fill-success/70" />
    </svg>
  );
}
