import { createFileRoute, Link } from "@tanstack/react-router";
import { ldScript, organizationNode, websiteNode, webApplicationNode } from "@/lib/seo/structured-data";
import { ArrowRight, Check, FilePlus2, FileSearch } from "lucide-react";
import { DecisionCompass } from "@/components/home/DecisionCompass";
import { DirectDropzone, DROPZONE_ID } from "@/components/home/DirectDropzone";
import { FeatureGrid } from "@/components/home/FeatureGrid";
import { HomeFaq, homeFaqJsonLd } from "@/components/home/HomeFaq";
import { PrivacyAdvantage } from "@/components/home/PrivacyAdvantage";
import { ScopeDisclosure } from "@/components/home/ScopeDisclosure";
import { StandardsBar } from "@/components/home/StandardsBar";
import { TaskMatrix } from "@/components/home/TaskMatrix";
import { Button } from "@/components/ui/button";

const TITLE = "E-Rechnung kostenlos erstellen & prüfen | Rechnik";
const DESCRIPTION = "XRechnung und ZUGFeRD kostenlos erstellen, öffnen und prüfen: lokal im Browser, ohne Konto, Werbung oder Datei-Upload. Für Selbstständige und Kleinunternehmer.";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:url", content: "https://rechnik.de/" }, { property: "og:type", content: "website" },
      { property: "og:image", content: "https://rechnik.de/og-image.png" }, { property: "og:image:width", content: "1200" }, { property: "og:image:height", content: "630" }, { name: "twitter:image", content: "https://rechnik.de/og-image.png" }, { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://rechnik.de/" }],
    scripts: [
      ldScript([
        organizationNode(),
        websiteNode(),
        webApplicationNode({
          name: "Rechnik – E-Rechnung prüfen und erstellen",
          path: "/",
          description: DESCRIPTION,
          features: ["XRechnung und ZUGFeRD lokal im Browser öffnen", "Technische Prüfung nach den Spezifikationen von KoSIT, FeRD und OpenPeppol", "ZUGFeRD-PDF, XRechnung und Peppol-Rechnung erstellen", "Kleinunternehmer-Rechnung nach § 19 UStG", "GiroCode (EPC-QR) auf der PDF-Rechnung", "Freiwilliges lokales Rechnungsjournal mit Monats-Belegpaket"],
        }),
      ]),
      { type: "application/ld+json", children: homeFaqJsonLd() },
    ],
  }),
  component: GermanHomePage,
});

const HERO_POINTS = [
  "XRechnung und ZUGFeRD – auch für Kleinunternehmer (§ 19 UStG)",
  "Technische Prüfung nach den Spezifikationen von KoSIT, FeRD und Peppol",
  "Dauerhaft kostenlos, werbefrei & ohne Registrierung",
] as const;

function focusDropzone() {
  const zone = document.getElementById(DROPZONE_ID);
  zone?.scrollIntoView({ behavior: "smooth", block: "center" });
  zone?.focus({ preventScroll: true });
}

function GermanHomePage() {
  return (
    <div className="space-y-16 sm:space-y-20">
      <section className="relative isolate">
        <div className="bg-hero-grid pointer-events-none absolute -inset-x-4 -top-8 bottom-0 -z-10 md:-inset-x-6" aria-hidden />
        <div className="grid items-center gap-8 pt-2 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pt-6">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3 py-1 text-xs font-medium text-foreground">
              <span className="relative flex h-2 w-2" aria-hidden>
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60 motion-reduce:animate-none" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-success" />
              </span>
              Ihre Rechnungsdateien bleiben auf Ihrem Gerät
            </p>
            <h1 className="mt-4 text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              E-Rechnungen prüfen und erstellen.<br className="hidden sm:block" /> <span className="text-primary">Rechnungsinhalte bleiben in Ihrem Browser.</span>
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Für Selbstständige und kleine Unternehmen: E-Rechnung öffnen, prüfen oder in wenigen Schritten selbst erstellen.
            </p>
            <ul className="mt-5 space-y-2">
              {HERO_POINTS.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-sm text-foreground sm:text-base">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success/15 text-success"><Check className="h-3.5 w-3.5" aria-hidden /></span>
                  {point}
                </li>
              ))}
            </ul>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Button asChild size="lg"><Link to="/de/erstellen"><FilePlus2 className="h-4 w-4" aria-hidden />Rechnung erstellen</Link></Button>
              <Button type="button" size="lg" variant="outline" onClick={focusDropzone}><FileSearch className="h-4 w-4" aria-hidden />Datei prüfen</Button>
            </div>
            <Link to="/de/wissen" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">
              Was ist eine E-Rechnung? Wissen lesen<ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <DirectDropzone />
        </div>
      </section>
      <StandardsBar />
      <DecisionCompass />
      <TaskMatrix />
      <PrivacyAdvantage />
      <FeatureGrid />
      <ScopeDisclosure />
      <HomeFaq />
    </div>
  );
}
