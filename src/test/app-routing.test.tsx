import { QueryClient } from "@tanstack/react-query";
import { createRouter, createMemoryHistory } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { ADMIN_PATH } from "@/lib/site";

const router = () => createRouter({ routeTree, context: { queryClient: new QueryClient() } });

// Match routes without running loaders or rendering: content loaders may need a
// network, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("serves the homepage at / without a redirect", () => {
    const home = router().routesById["/"];
    expect(home?.id).toBe("/");
    expect(home?.options.beforeLoad).toBeUndefined();
    expect(home?.options.staticData?.sitemap).toBe(true);
  });

  it("redirects /de to / and preserves query parameters and the fragment", async () => {
    const appRouter = createRouter({
      routeTree,
      context: { queryClient: new QueryClient() },
      history: createMemoryHistory({ initialEntries: ["/de?source=bookmark#faq"] }),
    });
    await appRouter.load();
    expect(appRouter.state.location.pathname).toBe("/");
    expect(appRouter.state.location.search).toEqual({ source: "bookmark" });
    expect(appRouter.state.location.hash).toBe("faq");
  });

  it.each([
    ["/de", "/de/"],
    ["/de/pruefen", "/de/pruefen"],
    ["/de/erstellen", "/de/erstellen"],
    ["/de/journal", "/de/journal"],
    ["/de/ratgeber", "/de/ratgeber"],
    ["/de/unterstuetzen", "/de/unterstuetzen"],
    ["/de/impressum", "/de/impressum"],
    ["/de/datenschutz", "/de/datenschutz"],
    ["/de/e-rechnungspflicht", "/de/e-rechnungspflicht"],
    ["/de/pflichtangaben", "/de/pflichtangaben"],
    ["/de/erste-schritte", "/de/erste-schritte"],
    ["/de/wissen", "/de/wissen/"],
    ["/de/wissen/xrechnung", "/de/wissen/$slug"],
  ])("matches the German public page %s", (path, routeId) => {
    const matches = router().matchRoutes(path);
    expect(matches.at(-1)?.routeId).toBe(routeId);
  });

  it.each([
    ["/generator", "/generator"],
    ["/journal", "/journal"],
    ["/guide", "/guide"],
    ["/pricing", "/pricing"],
    ["/de/preise", "/de/preise"],
    ["/impressum", "/impressum"],
    ["/datenschutz", "/datenschutz"],
    ["/wissen", "/wissen/"],
    ["/wissen/xrechnung", "/wissen/$slug"],
  ])("keeps the legacy address %s mapped to a redirect route", (path, routeId) => {
    const matches = router().matchRoutes(path);
    expect(matches.at(-1)?.routeId).toBe(routeId);
  });

  it("serves the operator console only at the secret address", () => {
    expect(router().matchRoutes(ADMIN_PATH).at(-1)?.routeId).toBe(ADMIN_PATH);
    expect(router().matchRoutes("/admin").at(-1)?.routeId).not.toBe("/admin");
  });
});
