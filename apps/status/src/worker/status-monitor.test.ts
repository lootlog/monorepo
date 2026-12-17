import { describe, expect, it, vi } from "vitest";
import { parseInfrastructureStatusJson } from "@lootlog/domain/infrastructure-status";
import { handleStatusWorkerRequest } from "./index";
import {
  handleStatusApiRequest,
  runStatusCheck,
  type StatusFetch,
  type StatusKVNamespace,
  type StatusProbeNamespace,
  type StatusWorkerEnvironment,
} from "./status-monitor";

function createMemoryKv(): StatusKVNamespace & { store: Map<string, string> } {
  const store = new Map<string, string>();

  return {
    store,
    get: async (key) => store.get(key) ?? null,
    put: async (key, value) => {
      store.set(key, value);
    },
  };
}

function createEnvironment(
  overrides: Partial<StatusWorkerEnvironment> = {},
): StatusWorkerEnvironment {
  return {
    API_ORIGIN: "https://api.lootlog.pl",
    AUTH_ORIGIN: "https://auth.lootlog.pl",
    GATEWAY_ORIGIN: "https://gateway.lootlog.pl",
    BATTLELOG_ORIGIN: "https://battlelog.lootlog.pl",
    ACTIVITY_ORIGIN: "https://activity.lootlog.pl",
    CATALOG_ORIGIN: "https://catalog.lootlog.pl",
    SEARCH_ORIGIN: "https://search.lootlog.pl",
    STATUS_PUBLIC_URL: "https://status.lootlog.pl",
    ...overrides,
  };
}

describe("status worker monitor", () => {
  it("marks all services operational and skips discord notification", async () => {
    const kv = createMemoryKv();
    const webhookUrl = "https://discord.com/api/webhooks/123/abc";

    const fetchFn = vi.fn<StatusFetch>(
      async () => new Response("ok", { status: 200 }),
    );

    const result = await runStatusCheck(
      createEnvironment({
        STATUS_KV: kv,
        DISCORD_STATUS_WEBHOOK_URL: webhookUrl,
      }),
      {
        fetchFn,
        now: () => new Date("2026-12-09T18:45:00.000Z"),
        retryDelayMs: 0,
      },
    );

    expect(result.overall).toBe("operational");
    expect(result.services).toHaveLength(7);
    expect(result.activeIncident).toBeNull();
    expect(result.history).toEqual([
      {
        hour: "2026-12-09T18:00:00.000Z",
        checks: 1,
        operationalChecks: 1,
        worstStatus: "operational",
      },
    ]);
    expect(fetchFn).toHaveBeenCalledTimes(7);
    expect(kv.store.has("status:snapshot")).toBe(true);
  });

  it("retries once before flagging an outage so transient blips do not alert", async () => {
    const kv = createMemoryKv();
    const attempts = new Map<string, number>();

    const fetchFn = vi.fn<StatusFetch>(async (url) => {
      const count = (attempts.get(url) ?? 0) + 1;
      attempts.set(url, count);

      if (url.includes("api.lootlog.pl") && count === 1) {
        return new Response("bad gateway", { status: 502 });
      }

      return new Response("ok", { status: 200 });
    });

    const result = await runStatusCheck(
      createEnvironment({
        STATUS_KV: kv,
        DISCORD_STATUS_WEBHOOK_URL: "https://discord.com/api/webhooks/123/abc",
      }),
      {
        fetchFn,
        now: () => new Date("2026-12-09T18:45:00.000Z"),
        retryDelayMs: 10,
        sleep: async () => undefined,
      },
    );

    expect(result.overall).toBe("operational");
    expect(result.activeIncident).toBeNull();
    expect(fetchFn).toHaveBeenCalledTimes(8);
  });

  it("detects full server outage, notifies discord, and resolves when server recovers", async () => {
    const kv = createMemoryKv();
    const webhookUrl = "https://discord.com/api/webhooks/123/abc";

    const discordPayloads: Array<{
      embeds: Array<{ title: string; description: string }>;
    }> = [];

    let serverDown = true;

    const fetchFn = vi.fn<StatusFetch>(async (url, init) => {
      if (url === webhookUrl) {
        discordPayloads.push(JSON.parse(String(init?.body)));

        return new Response(null, { status: 204 });
      }

      if (serverDown) {
        return new Response("origin unreachable", { status: 522 });
      }

      return new Response("ok", { status: 200 });
    });

    const env = createEnvironment({
      STATUS_KV: kv,
      DISCORD_STATUS_WEBHOOK_URL: webhookUrl,
    });

    const outage = await runStatusCheck(env, {
      fetchFn,
      now: () => new Date("2026-12-09T18:45:00.000Z"),
      retryDelayMs: 0,
    });

    expect(outage.overall).toBe("major_outage");
    expect(outage.activeIncident?.cause).toBe("server_unreachable");
    expect(discordPayloads).toHaveLength(1);
    expect(discordPayloads[0]?.embeds[0]?.title).toBe("Awaria serwera Lootlog");

    await runStatusCheck(env, {
      fetchFn,
      now: () => new Date("2026-12-09T18:47:00.000Z"),
      retryDelayMs: 0,
    });
    expect(discordPayloads).toHaveLength(1);

    serverDown = false;

    const recovered = await runStatusCheck(env, {
      fetchFn,
      now: () => new Date("2026-12-09T18:59:00.000Z"),
      retryDelayMs: 0,
    });

    expect(recovered.overall).toBe("operational");
    expect(recovered.activeIncident).toBeNull();
    expect(recovered.incidents[0]?.resolvedAt).toBe("2026-12-09T18:59:00.000Z");
    expect(discordPayloads).toHaveLength(2);
    expect(discordPayloads[1]?.embeds[0]?.title).toBe(
      "Usługi Lootlog wróciły do działania",
    );
    expect(discordPayloads[1]?.embeds[0]?.description).toContain("14 min");
  });

  it("serves stored snapshot with CORS headers and flags stale snapshots", async () => {
    const kv = createMemoryKv();
    const env = createEnvironment({ STATUS_KV: kv });

    await runStatusCheck(env, {
      fetchFn: async () => new Response("ok", { status: 200 }),
      now: () => new Date("2026-12-09T18:00:00.000Z"),
      retryDelayMs: 0,
    });

    const freshResponse = await handleStatusApiRequest(
      new Request("https://status.lootlog.pl/api/status"),
      env,
      { now: () => new Date("2026-12-09T18:05:00.000Z") },
    );

    expect(freshResponse.headers.get("access-control-allow-origin")).toBe("*");

    const freshPayload = parseInfrastructureStatusJson(
      await freshResponse.text(),
    );

    expect(freshPayload?.stale).toBe(false);

    const staleResponse = await handleStatusApiRequest(
      new Request("https://status.lootlog.pl/api/status"),
      env,
      { now: () => new Date("2026-12-09T18:15:00.000Z") },
    );

    const stalePayload = parseInfrastructureStatusJson(
      await staleResponse.text(),
    );

    expect(stalePayload?.stale).toBe(true);

    const slowCronResponse = await handleStatusApiRequest(
      new Request("https://status.lootlog.pl/api/status"),
      { ...env, STATUS_STALE_AFTER_MINUTES: "30" },
      { now: () => new Date("2026-12-09T18:15:00.000Z") },
    );

    expect(
      parseInfrastructureStatusJson(await slowCronResponse.text())?.stale,
    ).toBe(false);
  });

  it("routes /api/status to monitor and non-API requests to ASSETS", async () => {
    const assetsFetch = vi.fn(async () => new Response("<html>ok</html>"));
    const env = createEnvironment({ ASSETS: { fetch: assetsFetch } });

    const pageResponse = await handleStatusWorkerRequest(
      new Request("https://status.lootlog.pl/"),
      env,
    );

    expect(await pageResponse.text()).toBe("<html>ok</html>");
    expect(assetsFetch).toHaveBeenCalledTimes(1);

    const apiResponse = await handleStatusWorkerRequest(
      new Request("https://status.lootlog.pl/api/status"),
      env,
      { fetchFn: async () => new Response("ok", { status: 200 }) },
    );

    expect(apiResponse.status).toBe(200);

    const payload = parseInfrastructureStatusJson(await apiResponse.text());

    expect(payload?.overall).toBe("operational");
    expect(payload?.services).toHaveLength(7);
  });

  it("probes from the players' region and falls back to local probing when it fails", async () => {
    const regionalSnapshot = {
      id: "api",
      status: "operational",
      latencyMs: 42,
      httpStatus: 200,
      errorCode: null,
      checkedAt: "2026-12-09T18:00:00.000Z",
    } as const;

    const probeFetch = vi.fn(async () => Response.json([regionalSnapshot]));

    const probeGet = vi.fn(() => ({ fetch: probeFetch }));

    const statusProbe: StatusProbeNamespace = {
      idFromName: (name) => name,
      get: probeGet,
    };

    const localFetch = vi.fn<StatusFetch>(
      async () => new Response("ok", { status: 200 }),
    );

    const env = createEnvironment({ STATUS_PROBE: statusProbe });

    const regional = await runStatusCheck(env, {
      fetchFn: localFetch,
      retryDelayMs: 0,
    });

    expect(regional.services).toEqual([regionalSnapshot]);
    expect(probeGet).toHaveBeenCalledWith(expect.anything(), {
      locationHint: "eeur",
    });
    expect(localFetch).not.toHaveBeenCalled();

    probeFetch.mockResolvedValueOnce(new Response(null, { status: 500 }));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const fallback = await runStatusCheck(env, {
      fetchFn: localFetch,
      retryDelayMs: 0,
    });

    expect(fallback.services).toHaveLength(7);
    expect(localFetch).toHaveBeenCalledTimes(7);
  });
});
