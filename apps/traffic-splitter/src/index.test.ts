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
          "proxy-authorization": "Basic secret",
          cookie: "session=secret",
          "x-request-id": "request-1",
        },
        method: "POST",
      },
    );

    const response = await routeRequest(request, environment, upstreamFetch);
    const upstreamRequest = upstreamFetch.mock.calls[0]?.[0];

    expect(response.status).toBe(202);
    expect(response.headers.get("x-upstream")).toBe("web");
    expect(await response.text()).toBe("upstream");
    expect(upstreamRequest?.headers.has("proxy-authorization")).toBe(false);
    expect(upstreamRequest?.url).toBe(
      `${environment.WEB_ORIGIN}/@me?returnTo=%2Fsettings`,
    );
    expect(upstreamRequest?.method).toBe("POST");
    expect(await upstreamRequest?.text()).toBe("payload");
    expect(upstreamRequest?.headers.get("x-request-id")).toBe("request-1");
    expect(upstreamRequest?.headers.has("authorization")).toBe(false);
    expect(upstreamRequest?.headers.has("cookie")).toBe(false);
  });

  describe("build asset caching", () => {
    const immutable = "public, max-age=31536000, immutable";
    const revalidate = "public, max-age=0, must-revalidate";

    function requestAsset(path: string, method: string, response: Response) {
      return routeRequest(
        new Request(`https://dev.lootlog.pl${path}`, { method }),
        environment,
        () => Promise.resolve(response),
      );
    }

    it.each([
      ["/assets/index-CWxY3mJQ.js", "GET"],
      ["/assets/index-CWxY3mJQ.js", "HEAD"],
      ["/landing-assets/index-Bd93EuUb.js", "GET"],
    ])("lets browsers keep %s after a %s", async (path, method) => {
      const response = await requestAsset(
        path,
        method,
        new Response("script", {
          headers: {
            "cache-control": revalidate,
            "content-type": "application/javascript",
            etag: '"build"',
          },
        }),
      );

      expect(response.headers.get("cache-control")).toBe(immutable);
      expect(response.headers.get("etag")).toBe('"build"');
      expect(await response.text()).toBe("script");
    });

    it("lets browsers keep an asset they revalidated", async () => {
      const response = await requestAsset(
        "/assets/index-CWxY3mJQ.js",
        "GET",
        new Response(null, { headers: { etag: '"build"' }, status: 304 }),
      );

      expect(response.status).toBe(304);
      expect(response.body).toBeNull();
      expect(response.headers.get("cache-control")).toBe(immutable);
      expect(response.headers.get("etag")).toBe('"build"');
    });

    it.each([
      [
        "the HTML fallback",
        "/assets/a.js",
        "GET",
        200,
        "Text/HTML; charset=utf-8",
      ],
      ["an untyped response", "/assets/a.js", "GET", 200, null],
      ["a missing asset", "/landing-assets/a.js", "GET", 404, "text/plain"],
      ["a partial asset", "/assets/a.js", "GET", 206, "text/javascript"],
      ["a write", "/assets/a.js", "POST", 200, "text/javascript"],
      ["a similar path", "/assets-foo/a.js", "GET", 200, "text/javascript"],
    ])(
      "leaves %s as the upstream sent it",
      async (_name, path, method, status, contentType) => {
        const upstreamResponse = new Response(new Uint8Array([1]), {
          headers: {
            "cache-control": revalidate,
            ...(contentType && { "content-type": contentType }),
          },
          status,
        });

        const response = await requestAsset(path, method, upstreamResponse);

        expect(response.status).toBe(status);
        expect(response.headers.get("content-type")).toBe(contentType);
        expect(new Uint8Array(await response.arrayBuffer())).toEqual(
          new Uint8Array([1]),
        );
        expect(response.headers.get("cache-control")).toBe(revalidate);
      },
    );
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
