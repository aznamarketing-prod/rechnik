import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

const INLINE = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*/g;

/** Safe inline markdown: links (internal /… or https), **bold**, *italic*. Everything else stays text. */
export function renderInline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of text.matchAll(INLINE)) {
    const i = m.index ?? 0;
    if (i > last) out.push(text.slice(last, i));
    const [, label, href, bold, em] = m;
    if (label && href) {
      if (href.startsWith("/") && !href.startsWith("//")) {
        out.push(<Link key={k++} to={href as "/"} className="font-medium text-primary underline underline-offset-2">{label}</Link>);
      } else if (href.startsWith("https://")) {
        out.push(<a key={k++} href={href} target="_blank" rel="noreferrer noopener" className="text-primary underline underline-offset-2">{label} ↗</a>);
      } else out.push(label);
    } else if (bold) out.push(<strong key={k++}>{bold}</strong>);
    else if (em) out.push(<em key={k++}>{em}</em>);
    last = i + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function Block({ b }: { b: string }) {
  if (b.startsWith("### ")) return <h3 className="pt-1 text-lg font-semibold">{renderInline(b.slice(4))}</h3>;
  if (b.startsWith("## ")) return <h2 className="pt-3 text-xl font-semibold">{renderInline(b.slice(3))}</h2>;
  if (b.startsWith("> ")) {
    const inner = b.split("\n").map((l) => l.replace(/^>\s?/, "")).join("\n");
    return (
      <aside className="space-y-3 rounded-lg border-l-4 border-primary bg-muted/60 p-4">
        {inner.split(/\n{2,}|\n(?=- )/).filter(Boolean).map((p, i) => <Block key={i} b={p.trim()} />)}
      </aside>
    );
  }
  if (b.startsWith("- ")) {
    return <ul className="list-disc space-y-1.5 pl-5">{b.split("\n").map((l, j) => <li key={j}>{renderInline(l.replace(/^- /, ""))}</li>)}</ul>;
  }
  return <p className="leading-relaxed">{renderInline(b)}</p>;
}

export function ArticleBody({ content }: { content: string }) {
  const blocks = content.split(/\n{2,}(?!> )/).map((b) => b.trim()).filter(Boolean);
  return <div className="mt-6 min-w-0 space-y-4 break-words text-foreground">{blocks.map((b, i) => <Block key={i} b={b} />)}</div>;
}
