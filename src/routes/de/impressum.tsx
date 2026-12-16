import { createFileRoute } from "@tanstack/react-router";
import { breadcrumbNode, ldScript } from "@/lib/seo/structured-data";
import { LegalPage } from "@/components/legal/LegalPage";
import { OPERATOR as O } from "@/content/operator";

const desc = "Impressum von Rechnik – ein Angebot von AZNA Marketing, Frankfurt am Main.";

export const Route = createFileRoute("/de/impressum")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [{ title: "Impressum – Rechnik" }, { name: "description", content: desc }, { property: "og:title", content: "Impressum – Rechnik" }, { property: "og:description", content: desc }, { property: "og:url", content: "https://rechnik.de/de/impressum" }, { property: "og:type", content: "website" }, { property: "og:image", content: "https://rechnik.de/og-image.png" }, { property: "og:image:width", content: "1200" }, { property: "og:image:height", content: "630" }, { name: "twitter:image", content: "https://rechnik.de/og-image.png" }, { name: "twitter:card", content: "summary_large_image" }],
    links: [{ rel: "canonical", href: "https://rechnik.de/de/impressum" }],
    scripts: [ldScript([breadcrumbNode([["Impressum", "/de/impressum"]])])],
  }),
  component: () => (
    <LegalPage title="Impressum" subtitle={`${O.brand} ist ein Angebot von ${O.company}.`} sections={[
      { h: "Angaben gemäß § 5 DDG", p: [`Diensteanbieter / Inhaber:\n${O.owner}\nhandelnd unter ${O.company} (${O.legalForm})\n${O.street}\n${O.city}\n${O.country}`] },
      { h: "Kontakt", p: [`Telefon: ${O.phone}\nE-Mail: ${O.email}`] },
      { h: "Umsatzsteuer-ID", p: [`Umsatzsteuer-Identifikationsnummer gemäß § 27a Umsatzsteuergesetz: ${O.vatId}`] },
      { h: "Handelsregister", p: ["Nicht im Handelsregister eingetragen (Einzelunternehmen)."] },
      { h: "Leistungsumfang", p: ["Technische Anzeige, Erstellung und Prüfung elektronischer Rechnungen. Keine individuelle Rechts- oder Steuerberatung. Die Anwendung beurteilt nicht die tatsächlichen Voraussetzungen einer Steuerbefreiung, eines Steuersatzes oder des Vorsteuerabzugs."] },
    ]} />
  ),
});
