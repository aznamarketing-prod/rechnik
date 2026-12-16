export type SeoEntry = {
  id: string; type: "article" | "glossary"; slug: string; title: string;
  meta_description: string | null; summary: string | null; content: string;
  is_published: boolean; updated_at: string;
};
