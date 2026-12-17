import { describe, expect, it, vi } from "vitest";
import {
  routeRequest,
  type TrafficSplitterEnvironment,
  type UpstreamFetch,
} from "./index";

const environment = {
  API_ORIGIN: "https://dev-api.lootlog.pl",
  BATTLELOG_ORIGIN: "https://dev-battlelog.lootlog.pl",
  DOCS_ORIGIN: "https://lootlog-docs-develop.example.workers.dev",
  LANDING_ORIGIN: "https://develop.lootlog-landing.pages.dev",
  WEB_ORIGIN: "https://develop.lootlog-web-monorepo.pages.dev",
} satisfies TrafficSplitterEnvironment;

const productionEnvironment = {
  API_ORIGIN: "https://api.lootlog.pl",
  BATTLELOG_ORIGIN: "https://battlelog.lootlog.pl",
  DOCS_ORIGIN: "https://lootlog-docs.example.workers.dev",
  LANDING_ORIGIN: "https://lootlog-landing.pages.dev",
  WEB_ORIGIN: "https://lootlog-web-monorepo.pages.dev",
} satisfies TrafficSplitterEnvironment;

describe("traffic splitter", () => {
  it.each([
    ["/", environment.LANDING_ORIGIN],
    ["/privacy-policy/", environment.LANDING_ORIGIN],
    ["/terms-of-service", environment.LANDING_ORIGIN],
    ["/blog", environment.LANDING_ORIGIN],
    ["/blog/", environment.LANDING_ORIGIN],
    ["/blog/ustawienia-timerow/", environment.LANDING_ORIGIN],
    ["/blog/unknown-article?source=discord", environment.LANDING_ORIGIN],
    ["/blogger", environment.WEB_ORIGIN],
    ["/landing-assets/app.css", environment.LANDING_ORIGIN],
    ["/brand/lootlog-mark.svg", environment.LANDING_ORIGIN],
    ["/screenshots/dashboard-current.png", environment.LANDING_ORIGIN],
    ["/favicon.ico", environment.LANDING_ORIGIN],
    ["/robots.txt", environment.LANDING_ORIGIN],
    ["/sitemap.xml", environment.LANDING_ORIGIN],
    ["/docs-assets/docs.js", environment.DOCS_ORIGIN],
    ["/__tsr/staticServerFnCache/page.json", environment.DOCS_ORIGIN],
    ["/api/search?query=loot", environment.DOCS_ORIGIN],
    ["/@me", environment.WEB_ORIGIN],
    ["/assets/web.js", environment.WEB_ORIGIN],
  ])("routes %s to %s", async (path, expectedOrigin) => {
    const upstreamFetch = vi.fn<UpstreamFetch>((request) =>
      Promise.resolve(Response.json({ url: request.url })),
    );

    await routeRequest(
      new Request(`https://dev.lootlog.pl${path}`),
      environment,
      upstreamFetch,
    );

    expect(upstreamFetch.mock.calls[0]?.[0].url).toBe(
      new URL(path, expectedOrigin).href,
    );
  });

  it.each([
    ["/landing-assets/app.css", productionEnvironment.LANDING_ORIGIN],
    ["/robots.txt", productionEnvironment.LANDING_ORIGIN],
    ["/sitemap.xml", productionEnvironment.LANDING_ORIGIN],
    ["/docs-assets/docs.js", productionEnvironment.DOCS_ORIGIN],
    ["/@me", productionEnvironment.WEB_ORIGIN],
  ])("routes production path %s to %s", async (path, expectedOrigin) => {
    const upstreamFetch = vi.fn<UpstreamFetch>((request) =>
      Promise.resolve(Response.json({ url: request.url })),
    );

    await routeRequest(
      new Request(`https://lootlog.pl${path}`),
      productionEnvironment,
      upstreamFetch,
    );

    expect(upstreamFetch.mock.calls[0]?.[0].url).toBe(
      new URL(path, expectedOrigin).href,
    );
  });

  it.each([
    ["/docs", "GET", "/"],
    ["/docs/battle-panel/?source=search", "GET", "/battle-panel?source=search"],
    ["/docs/installation", "HEAD", "/installation"],
  ])(
    "redirects the production document %s to the docs subdomain",
    async (path, method, target) => {
      const upstreamFetch = vi.fn<UpstreamFetch>(() =>
        Promise.resolve(new Response("documentation")),
      );

      const response = await routeRequest(
        new Request(`https://lootlog.pl${path}`, { method }),
        productionEnvironment,
        upstreamFetch,
      );

      expect(response.status).toBe(308);
      expect(response.headers.get("location")).toBe(
        `https://docs.lootlog.pl${target}`,
      );
      expect(upstreamFetch).not.toHaveBeenCalled();
    },
  );

  it("opens development guides on their own origin", async () => {
    const response = await routeRequest(
      new Request("https://dev.lootlog.pl/docs/getting-started/"),
      environment,
      vi.fn<UpstreamFetch>(),
    );

    expect(response.headers.get("location")).toBe(
      `${environment.DOCS_ORIGIN}/getting-started`,
    );
  });

  it("keeps documentation requests with a body on the upstream", async () => {
    const upstreamFetch = vi.fn<UpstreamFetch>((request) =>
      Promise.resolve(new Response(request.body)),
    );

    const response = await routeRequest(
      new Request("https://lootlog.pl/docs/installation", {
        method: "POST",
        body: "payload",
      }),
      productionEnvironment,
      upstreamFetch,
    );

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("payload");
  });

  it.each([
    ["https://dev.lootlog.pl/@me", environment.WEB_ORIGIN],
    ["https://example.com/docs", environment.WEB_ORIGIN],
    ["not a URL", environment.WEB_ORIGIN],
  ])(
    "routes a Web or untrusted legacy asset referred by %s to %s",
    async (referer, expectedOrigin) => {
      const upstreamFetch = vi.fn<UpstreamFetch>((request) =>
        Promise.resolve(Response.json({ url: request.url })),
      );

      const request = new Request("https://dev.lootlog.pl/assets/legacy.js", {
        headers: { referer },
      });

      await routeRequest(request, environment, upstreamFetch);

      expect(upstreamFetch.mock.calls[0]?.[0].url).toBe(
        `${expectedOrigin}/assets/legacy.js`,
      );
    },
  );

  it.each([
    {
      alias: "landing",
      pagePath: "/",
      upstreamOrigin: environment.LANDING_ORIGIN,
    },
    {
      alias: "docs",
      pagePath: "/docs/features",
      upstreamOrigin: environment.DOCS_ORIGIN,
    },
  ])(
    "preserves the $alias origin across nested legacy assets",
    async ({ alias, pagePath, upstreamOrigin }) => {
      const upstreamFetch = vi.fn<UpstreamFetch>((request) =>
        Promise.resolve(Response.json({ url: request.url })),
      );

      const assetUrl = "https://dev.lootlog.pl/assets/entry.css?theme=dark";

      const redirectResponse = await routeRequest(
        new Request(assetUrl, {
          headers: { referer: `https://dev.lootlog.pl${pagePath}` },
        }),
        environment,
        upstreamFetch,
      );

      const taggedAssetUrl = `https://dev.lootlog.pl/__legacy-assets/${alias}/assets/entry.css?theme=dark`;

      expect(redirectResponse.status).toBe(307);
      expect(redirectResponse.headers.get("location")).toBe(taggedAssetUrl);
      expect(redirectResponse.headers.get("cache-control")).toBe(
        "private, no-store",
      );
      expect(redirectResponse.headers.get("vary")).toBe("Referer");
      expect(upstreamFetch).not.toHaveBeenCalled();

      await routeRequest(
        new Request(taggedAssetUrl),
        environment,
        upstreamFetch,
      );

      expect(upstreamFetch.mock.calls[0]?.[0].url).toBe(
        `${upstreamOrigin}/assets/entry.css?theme=dark`,
      );

      const nestedResponse = await routeRequest(
        new Request("https://dev.lootlog.pl/assets/nested.woff2", {
          headers: { referer: taggedAssetUrl },
        }),
        environment,
        upstreamFetch,
      );

      expect(nestedResponse.status).toBe(307);
      expect(nestedResponse.headers.get("location")).toBe(
        `https://dev.lootlog.pl/__legacy-assets/${alias}/assets/nested.woff2`,
      );
    },
  );

  it.each([
    {
      alias: "landing",
      upstreamOrigin: environment.LANDING_ORIGIN,
    },
    {
      alias: "docs",
      upstreamOrigin: environment.DOCS_ORIGIN,
    },
  ])(
    "recovers the $alias origin from an untagged cached legacy parent",
    async ({ alias, upstreamOrigin }) => {
      const parentPath = "/assets/cached-parent.css?version=1";

      const upstreamFetch = vi.fn<UpstreamFetch>((request) => {
        const requestOrigin = new URL(request.url).origin;

        const contentType =
          request.method === "HEAD" && requestOrigin === upstreamOrigin
            ? "text/css"
            : "text/html";

        return Promise.resolve(
          new Response(null, {
            headers: { "content-type": contentType },
            status: 200,
          }),
        );
      });

      const response = await routeRequest(
        new Request("https://dev.lootlog.pl/assets/nested.woff2", {
          headers: {
            authorization: "Bearer secret",
            cookie: "session=secret",
            referer: `https://dev.lootlog.pl${parentPath}`,
          },
        }),
        environment,
        upstreamFetch,
      );

      expect(response.status).toBe(307);
      expect(response.headers.get("location")).toBe(
        `https://dev.lootlog.pl/__legacy-assets/${alias}/assets/nested.woff2`,
      );
      expect(
        upstreamFetch.mock.calls.map(([request]) => ({
          method: request.method,
          url: request.url,
        })),
      ).toContainEqual({
        method: "HEAD",
        url: `${upstreamOrigin}${parentPath}`,
      });
      expect(
        upstreamFetch.mock.calls.every(
          ([request]) =>
            !request.headers.has("authorization") &&
            !request.headers.has("cookie"),
        ),
      ).toBe(true);
    },
  );

  it("keeps an untagged cached Web parent on the Web origin", async () => {
    const parentPath = "/assets/cached-web.js";
    const childPath = "/assets/web-chunk.js";

    const upstreamFetch = vi.fn<UpstreamFetch>((request) => {
      if (request.method === "HEAD") {
        if (new URL(request.url).origin === environment.DOCS_ORIGIN) {
          return Promise.reject(new Error("Docs origin unavailable"));
        }

        return Promise.resolve(
          new Response(null, {
            headers: { "content-type": "application/javascript" },
          }),
        );
      }

      return Promise.resolve(Response.json({ url: request.url }));
    });

    const response = await routeRequest(
      new Request(`https://dev.lootlog.pl${childPath}`, {
        headers: { referer: `https://dev.lootlog.pl${parentPath}` },
      }),
      environment,
      upstreamFetch,
    );

    expect(response.status).toBe(200);

    const forwardedRequests = upstreamFetch.mock.calls.map(([request]) => ({
      method: request.method,
      url: request.url,
    }));

    expect(
      forwardedRequests.filter(({ method }) => method === "HEAD"),
    ).toHaveLength(3);
    expect(forwardedRequests.at(-1)).toEqual({
      method: "GET",
      url: `${environment.WEB_ORIGIN}${childPath}`,
    });
  });

  it.each([
    "//attacker.example/collect",
    "///attacker.example/collect",
    String.raw`/\\attacker.example/collect`,
    "/%2F%2Fattacker.example/collect",
  ])("keeps the selected upstream origin for %s", async (pathname) => {
    const upstreamFetch = vi.fn<UpstreamFetch>((request) =>
      Promise.resolve(Response.json({ url: request.url })),
    );

    const incomingRequest = new Request(
      `https://dev.lootlog.pl${pathname}?source=dev`,
    );

    await routeRequest(incomingRequest, environment, upstreamFetch);

    const upstreamRequest = upstreamFetch.mock.calls[0]?.[0];
    const upstreamUrl = new URL(upstreamRequest?.url ?? "");

    expect(upstreamUrl.origin).toBe(environment.WEB_ORIGIN);
    expect(upstreamUrl.pathname).toBe(new URL(incomingRequest.url).pathname);
    expect(upstreamUrl.search).toBe("?source=dev");
  });

  it("preserves request semantics without forwarding credentials", async () => {
    const upstreamResponse = new Response("upstream", {
      headers: { "x-upstream": "web" },
      status: 202,
    });

    const upstreamFetch = vi.fn<UpstreamFetch>(() =>
      Promise.resolve(upstreamResponse),
    );

    const request = new Request(
      "https://dev.lootlog.pl/@me?returnTo=%2Fsettings",
      {
        body: "payload",
        headers: {
          authorization: "Bearer secret",
          cookie: "session=secret",
          "x-request-id": "request-1",
        },
        method: "POST",
      },
    );

    const response = await routeRequest(request, environment, upstreamFetch);
    const upstreamRequest = upstreamFetch.mock.calls[0]?.[0];

    expect(response).toBe(upstreamResponse);
    expect(upstreamRequest?.url).toBe(
      `${environment.WEB_ORIGIN}/@me?returnTo=%2Fsettings`,
    );
    expect(upstreamRequest?.method).toBe("POST");
    expect(await upstreamRequest?.text()).toBe("payload");
    expect(upstreamRequest?.headers.get("x-request-id")).toBe("request-1");
    expect(upstreamRequest?.headers.has("authorization")).toBe(false);
    expect(upstreamRequest?.headers.has("cookie")).toBe(false);
  });

  describe("battle link previews", () => {
    const battleId = "01a1067f-44e4-7000-9d23-a16542758469";

    const discordBot =
      "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)";

    const publicBattle = {
      type: "2v1",
      world: "luvia",
      winner: "Femboi Carti",
      hasFlee: false,
      unfinished: false,
      warriors: [
        { name: "Piabi", lvl: 190, prof: "m", team: 1 },
        { name: "Femboi Carti", lvl: 190, prof: "h", team: 2 },
        { name: "<Uloj>", lvl: 190, prof: "w", team: 1 },
      ],
    };

    function createUpstream(battleResponse: Response) {
      return vi.fn<UpstreamFetch>((request) =>
        Promise.resolve(
          request.url.startsWith(environment.BATTLELOG_ORIGIN)
            ? battleResponse
            : new Response("<!doctype html><div id=root></div>", {
                headers: { "content-type": "text/html" },
              }),
        ),
      );
    }

    function requestBattle(userAgent: string) {
      return new Request(`https://dev.lootlog.pl/battles/${battleId}?tab=log`, {
        headers: { "user-agent": userAgent },
      });
    }

    it("gives an unfurling bot the battle's Open Graph tags", async () => {
      const upstreamFetch = createUpstream(Response.json(publicBattle));

      const response = await routeRequest(
        requestBattle(discordBot),
        environment,
        upstreamFetch,
      );

      const html = await response.text();

      expect(upstreamFetch).toHaveBeenCalledOnce();
      expect(upstreamFetch.mock.calls[0]?.[0].url).toBe(
        `${environment.BATTLELOG_ORIGIN}/battles/public/${battleId}`,
      );
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(html).toContain(
        '<meta property="og:title" content="Piabi (190m), &lt;Uloj&gt; (190w) vs Femboi Carti (190h)" />',
      );
      expect(html).toContain(
        '<meta property="og:description" content="Zwycięzca: Femboi Carti · Luvia · 2v1" />',
      );
      expect(html).toContain(
        `<meta property="og:url" content="https://dev.lootlog.pl/battles/${battleId}" />`,
      );
    });

    it("does not name a winner for a fled battle", async () => {
      const upstreamFetch = createUpstream(
        Response.json({ ...publicBattle, winner: "?", hasFlee: true }),
      );

      const response = await routeRequest(
        requestBattle(discordBot),
        environment,
        upstreamFetch,
      );

      expect(await response.text()).toContain(
        'content="Walka zakończona ucieczką · Luvia · 2v1"',
      );
    });

    it("serves people the web app without asking Battlelog", async () => {
      const upstreamFetch = createUpstream(Response.json(publicBattle));

      await routeRequest(
        requestBattle("Mozilla/5.0 (Macintosh) Chrome/142.0"),
        environment,
        upstreamFetch,
      );

      expect(upstreamFetch).toHaveBeenCalledOnce();
      expect(upstreamFetch.mock.calls[0]?.[0].url).toBe(
        `${environment.WEB_ORIGIN}/battles/${battleId}?tab=log`,
      );
    });

    it("serves the web app for a battle link with a malformed id", async () => {
      const upstreamFetch = createUpstream(Response.json(publicBattle));

      const response = await routeRequest(
        new Request("https://dev.lootlog.pl/battles/%E0%A4%A", {
          headers: { "user-agent": discordBot },
        }),
        environment,
        upstreamFetch,
      );

      expect(response.status).toBe(200);
      expect(upstreamFetch).toHaveBeenCalledOnce();
      expect(upstreamFetch.mock.calls[0]?.[0].url).toBe(
        `${environment.WEB_ORIGIN}/battles/%E0%A4%A`,
      );
    });

    it("falls back to the web app when the battle is not public", async () => {
      const upstreamFetch = createUpstream(new Response(null, { status: 404 }));

      const response = await routeRequest(
        requestBattle(discordBot),
        environment,
        upstreamFetch,
      );

      expect(upstreamFetch.mock.calls[1]?.[0].url).toBe(
        `${environment.WEB_ORIGIN}/battles/${battleId}?tab=log`,
      );
      expect(await response.text()).not.toContain("og:title");
    });
  });

  describe("wrapped link previews", () => {
    const token = "Zx3kQ9-_aB7cD1eF2gH4iJ";

    const discordBot =
      "Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)";

    const sharedWrapped = {
      year: 2026,
      character: { name: "<Merkey>", icon: null, world: "luvia" },
      loots: { total: 12843, legends: 37 },
      kills: { total: 284519 },
      pvp: { wins: 1284, losses: 97 },
      online: { minutes: 61234 },
      style: "forge",
    };

    function createUpstream(wrappedResponse: Response) {
      return vi.fn<UpstreamFetch>((request) =>
        Promise.resolve(
          request.url.startsWith(environment.API_ORIGIN)
            ? wrappedResponse
            : new Response("<!doctype html><div id=root></div>", {
                headers: { "content-type": "text/html" },
              }),
        ),
      );
    }

    function requestWrapped(userAgent: string) {
      return new Request(`https://dev.lootlog.pl/wrapped/${token}?slide=2`, {
        headers: { "user-agent": userAgent },
      });
    }

    it("gives an unfurling bot the year's figures and its card image", async () => {
      const upstreamFetch = createUpstream(Response.json(sharedWrapped));

      const response = await routeRequest(
        requestWrapped(discordBot),
        environment,
        upstreamFetch,
      );

      const html = await response.text();

      expect(upstreamFetch).toHaveBeenCalledOnce();
      expect(upstreamFetch.mock.calls[0]?.[0].url).toBe(
        `${environment.API_ORIGIN}/public/wrapped/${token}`,
      );
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(response.headers.get("vary")).toBe("User-Agent");
      expect(html).toContain(
        '<meta property="og:title" content="Lootlog Wrapped 2026 – &lt;Merkey&gt;" />',
      );
      expect(html).toContain(
        '<meta property="og:description" content="Łupy: 12\u00a0843 · Legendy: 37 · PvP: 1284:97 · Godziny: 1\u00a0021" />',
      );
      expect(html).toContain(
        `<meta property="og:image" content="${environment.API_ORIGIN}/public/wrapped/${token}/card.png" />`,
      );
      expect(html).toContain(
        `<meta property="og:url" content="https://dev.lootlog.pl/wrapped/${token}" />`,
      );
    });

    it("titles a year without a character by the year alone", async () => {
      const upstreamFetch = createUpstream(
        Response.json({ ...sharedWrapped, character: null }),
      );

      const response = await routeRequest(
        requestWrapped(discordBot),
        environment,
        upstreamFetch,
      );

      expect(await response.text()).toContain(
        '<meta property="og:title" content="Lootlog Wrapped 2026" />',
      );
    });

    it("serves people the web app without asking the API", async () => {
      const upstreamFetch = createUpstream(Response.json(sharedWrapped));

      await routeRequest(
        requestWrapped("Mozilla/5.0 (Macintosh) Chrome/142.0"),
        environment,
        upstreamFetch,
      );

      expect(upstreamFetch).toHaveBeenCalledOnce();
      expect(upstreamFetch.mock.calls[0]?.[0].url).toBe(
        `${environment.WEB_ORIGIN}/wrapped/${token}?slide=2`,
      );
    });

    it("falls back to the web app when the link is no longer shared", async () => {
      const upstreamFetch = createUpstream(new Response(null, { status: 404 }));

      const response = await routeRequest(
        requestWrapped(discordBot),
        environment,
        upstreamFetch,
      );

      expect(upstreamFetch.mock.calls[1]?.[0].url).toBe(
        `${environment.WEB_ORIGIN}/wrapped/${token}?slide=2`,
      );
      expect(await response.text()).not.toContain("og:title");
    });
  });
});
