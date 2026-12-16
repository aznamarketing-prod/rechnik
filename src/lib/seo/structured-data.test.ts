import { describe, expect, it } from "vitest";
import { breadcrumbNode, ldScript, organizationNode, webApplicationNode } from "./structured-data";
import { REPO_URL } from "@/lib/open-source";

describe("structured data", () => {
  it("links the current repository as source code, not as the app's identity", () => {
    const app = webApplicationNode({ name: "Rechnik", path: "/", description: "d", features: [] });
    expect(app["isBasedOn"]).toEqual({
      "@type": "SoftwareSourceCode",
      "@id": `${REPO_URL}#source`,
      name: "Rechnik Quelltext",
      url: REPO_URL,
      codeRepository: REPO_URL,
      license: `${REPO_URL}/blob/main/LICENSE`,
    });
    expect(app).not.toHaveProperty("codeRepository");
    expect(app).not.toHaveProperty("sameAs");
  });
  it("marks the tools as free (price 0 EUR)", () => {
    const app = webApplicationNode({ name: "x", path: "/de/pruefen", description: "d", features: [] });
    expect(app["offers"]).toEqual({ "@type": "Offer", price: "0", priceCurrency: "EUR" });
    expect(app["url"]).toBe("https://rechnik.de/de/pruefen");
    expect("license" in app).toBe(false);
    expect(webApplicationNode({ name: "x", path: "/", description: "d", features: [], license: "https://example.org/LICENSE" })["license"]).toBe("https://example.org/LICENSE");
  });

  it("uses the imprint operator and never adds ratings", () => {
    const org = organizationNode();
    const json = JSON.stringify(org);
    expect(json).toContain("AZNA Marketing");
    expect(json).toContain("60435");
    expect(json).not.toMatch(/aggregateRating|review/i);
  });

  it("starts breadcrumbs at the German home page", () => {
    const crumbs = breadcrumbNode([["Prüfen", "/de/pruefen"]]);
    expect(crumbs["itemListElement"]).toEqual([
      { "@type": "ListItem", position: 1, name: "Startseite", item: "https://rechnik.de/" },
      { "@type": "ListItem", position: 2, name: "Prüfen", item: "https://rechnik.de/de/pruefen" },
    ]);
  });

  it("escapes < so knowledge content cannot close the script tag", () => {
    expect(ldScript([{ name: "</script><b>" }]).children).not.toContain("</script>");
  });
});
