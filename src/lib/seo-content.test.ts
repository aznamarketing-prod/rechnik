import { describe, expect, it } from "vitest";
import { getPublished, listPublished } from "./seo-content";
describe("static published content", () => {
  it("keeps the original articles and resolves the expanded curated collection", async () => {
    const entries = await listPublished();
    expect(entries).toHaveLength(7);
    expect(new Set(entries.map((e) => e.slug)).size).toBe(7);
    for (const slug of ["was-ist-eine-e-rechnung", "e-rechnung-kleinunternehmer", "e-rechnung-aufbewahren-ausdrucken", "e-rechnung-oeffnen-xml-lesbar-machen", "xrechnung-oder-zugferd", "xrechnung-fehlermeldung-beheben", "leitweg-id-pruefen-aufbau"]) {
      expect(await getPublished(slug)).not.toBeNull();
    }
    expect(entries.every((e) => e.is_published && Number.isFinite(Date.parse(e.updated_at)))).toBe(true);
    expect((await getPublished("was-ist-eine-e-rechnung"))?.updated_at).toBe("2026-11-24T09:43:54.96+00:00");
  });
  it("resolves published entries and returns null for unknown slugs", async () => {
    expect((await getPublished("was-ist-eine-e-rechnung"))?.slug).toBe("was-ist-eine-e-rechnung");
    expect(await getPublished("does-not-exist")).toBeNull();
  });
});