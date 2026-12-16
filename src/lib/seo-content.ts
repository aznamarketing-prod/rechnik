import type { SeoEntry } from "@/types/seo";
import { STATIC_ARTICLES } from "./wissen/static-articles";
export type { SeoEntry } from "@/types/seo";

export function slugify(t: string) {
  return t.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}

export async function listPublished(): Promise<SeoEntry[]> {
  return STATIC_ARTICLES.filter((entry) => entry.is_published).sort((a, b) => a.title.localeCompare(b.title, "de"));
}

export async function getPublished(slug: string): Promise<SeoEntry | null> {
  return STATIC_ARTICLES.find((entry) => entry.is_published && entry.slug === slug) ?? null;
}
