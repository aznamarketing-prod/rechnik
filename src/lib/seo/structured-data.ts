import { OPERATOR } from "@/content/operator";
import { SITE_URL } from "@/lib/site";
import { REPO_URL } from "@/lib/open-source";

/** Schema.org JSON-LD builders. Facts only: no ratings, reviews or claims the UI does not make. */
const ORG_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const GLOSSARY_ID = `${SITE_URL}/de/wissen#glossar`;
const LANG = "de-DE";

type Node = Record<string, unknown>;

export const abs = (path: string) => {
  const url = new URL(path, SITE_URL);
  return url.pathname === "/" ? url.href : url.href.replace(/\/$/, "");
};

/** One <script type="application/ld+json"> with an @graph; "<" is escaped so content can never close the tag. */
export function ldScript(nodes: Node[]) {
  return {
    type: "application/ld+json",
    children: JSON.stringify({ "@context": "https://schema.org", "@graph": nodes }).replace(/</g, "\\u003c"),
  };
}

export function organizationNode(): Node {
  const [postalCode = "", ...locality] = OPERATOR.city.split(" ");
  return {
    "@type": "Organization",
    "@id": ORG_ID,
    name: OPERATOR.brand,
    url: SITE_URL,
    logo: `${SITE_URL}/favicon.svg`,
    image: `${SITE_URL}/og-image.png`,
    email: OPERATOR.email,
    parentOrganization: {
      "@type": "Organization",
      name: OPERATOR.company,
      vatID: OPERATOR.vatId.replace(/\s/g, ""),
      address: {
        "@type": "PostalAddress",
        streetAddress: OPERATOR.street,
        postalCode,
        addressLocality: locality.join(" "),
        addressCountry: "DE",
      },
    },
  };
}

export function websiteNode(): Node {
  return { "@type": "WebSite", "@id": WEBSITE_ID, url: `${SITE_URL}/`, name: OPERATOR.brand, inLanguage: LANG, publisher: { "@id": ORG_ID } };
}

export function webApplicationNode(input: { name: string; path: string; description: string; features: string[]; license?: string }): Node {
  return {
    "@type": "WebApplication",
    "@id": `${abs(input.path)}#app`,
    name: input.name,
    url: abs(input.path),
    description: input.description,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Alle (Webbrowser)",
    browserRequirements: "Aktueller Webbrowser mit JavaScript",
    inLanguage: LANG,
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
    featureList: input.features,
    ...(input.license ? { license: input.license } : {}),
    // codeRepository belongs to SoftwareSourceCode, not SoftwareApplication.
    ...(REPO_URL ? { isBasedOn: {
      "@type": "SoftwareSourceCode",
      "@id": `${REPO_URL}#source`,
      name: "Rechnik Quelltext",
      url: REPO_URL,
      codeRepository: REPO_URL,
      license: `${REPO_URL}/blob/main/LICENSE`,
    } } : {}),
    publisher: { "@id": ORG_ID },
  };
}

/** Breadcrumb from the German home page down to the given crumbs. */
export function breadcrumbNode(crumbs: Array<[name: string, path: string]>): Node {
  const all: Array<[string, string]> = [["Startseite", "/"], ...crumbs];
  return {
    "@type": "BreadcrumbList",
    itemListElement: all.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(path) })),
  };
}

export function techArticleNode(input: { headline: string; path: string; description: string; dateModified?: string; about?: string[] }): Node {
  return {
    "@type": "TechArticle",
    "@id": `${abs(input.path)}#article`,
    headline: input.headline,
    description: input.description,
    url: abs(input.path),
    mainEntityOfPage: abs(input.path),
    inLanguage: LANG,
    ...(input.dateModified ? { dateModified: input.dateModified } : {}),
    ...(input.about ? { about: input.about.map((name) => ({ "@type": "Thing", name })) } : {}),
    author: { "@id": ORG_ID },
    publisher: { "@id": ORG_ID },
    isPartOf: { "@id": WEBSITE_ID },
  };
}

export function definedTermNode(input: { name: string; path: string; description: string }): Node {
  return {
    "@type": "DefinedTerm",
    "@id": `${abs(input.path)}#term`,
    name: input.name,
    description: input.description,
    url: abs(input.path),
    inLanguage: LANG,
    inDefinedTermSet: { "@type": "DefinedTermSet", "@id": GLOSSARY_ID, name: "Rechnik Glossar zur E-Rechnung", url: abs("/de/wissen") },
  };
}

export function collectionPageNode(input: { name: string; path: string; description: string; items: Array<{ name: string; path: string }> }): Node {
  return {
    "@type": "CollectionPage",
    "@id": `${abs(input.path)}#page`,
    name: input.name,
    description: input.description,
    url: abs(input.path),
    inLanguage: LANG,
    isPartOf: { "@id": WEBSITE_ID },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: input.items.length,
      itemListElement: input.items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, url: abs(it.path) })),
    },
  };
}
