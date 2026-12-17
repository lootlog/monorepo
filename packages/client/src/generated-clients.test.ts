import type { Schema } from "effect";
import { apiKeysListApiKeys } from "./generated/auth";
import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it, vi } from "#test/bun-test";
import {
  getHealthzControllerHealthCheckQueryOptions,
  getHealthzControllerHealthCheckQueryKey,
  healthzControllerHealthCheck,
  killsControllerGetMemberKills,
  publicGuildStatsCardControllerGetStatsCard,
  publicWrappedControllerGetSharedWrappedCard,
} from "./generated/main";

type TestFetch = (
  input: RequestInfo | URL,
  init?: RequestInit,
) => Promise<Response>;

describe("generated API clients", () => {
  it("checks required overview fields beside allOf while accepting null and extra fields", async () => {
    const read = (overview: Schema.Json) =>
      killsControllerGetMemberKills(
        { guildId: "guild", memberId: "1" },
        undefined,
        {
          apiClient: {
            baseUrl: "https://api.example.test",
            fetch: async () =>
              Response.json({
                member: null,
                overview,
                npcs: [],
                total: 0,
                nextCursor: null,
              }),
          },
        },
      );

    await expect(read({})).rejects.toMatchObject({
      name: "ApiError",
      status: 200,
    });
    await expect(read(null)).resolves.toMatchObject({ overview: null });

    const overview = {
      totalParticipations: 1,
      participationsByType: { HERO: 1 },
      extra: true,
    };

    await expect(read(overview)).resolves.toMatchObject({ overview });
  });

  it("returns both public cards without decoding PNG bytes as text", async () => {
    const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

    const options = {
      apiClient: {
        baseUrl: "https://api.example.test",
        fetch: async () =>
          new Response(bytes, { headers: { "content-type": "image/png" } }),
      },
    };

    const cards = await Promise.all([
      publicGuildStatsCardControllerGetStatsCard({ guildId: "guild" }, options),
      publicWrappedControllerGetSharedWrappedCard({ token: "token" }, options),
    ]);

    for (const card of cards) {
      expect(card.type).toBe("image/png");
      expect(new Uint8Array(await card.arrayBuffer())).toEqual(bytes);
    }
  });

  it("rejects a successful response with malformed nested API keys before handing it to the caller", async () => {
    const fetch = vi
      .fn<TestFetch>()
      .mockResolvedValueOnce(Response.json({ keys: [{ id: 1 }] }))
      .mockResolvedValueOnce(Response.json({ keys: [] }));

    const options = {
      apiClient: { baseUrl: "https://auth.example.test", fetch },
    };

    await expect(apiKeysListApiKeys(options)).rejects.toMatchObject({
      name: "ApiError",
      status: 200,
      data: undefined,
    });
    await expect(apiKeysListApiKeys(options)).resolves.toEqual({ keys: [] });
  });

  it("executes a core client without browser globals", async () => {
    const fetchImplementation = vi.fn<TestFetch>().mockResolvedValue(
      new Response("null", {
        headers: {
          "content-type": "application/json",
        },
        status: 200,
      }),
    );

    await healthzControllerHealthCheck({
      apiClient: {
        baseUrl: "https://core.example.test/api",
        fetch: fetchImplementation,
      },
    });

    expect(fetchImplementation).toHaveBeenCalledWith(
      new URL("https://core.example.test/api/healthz"),
      expect.objectContaining({
        method: "GET",
      }),
    );
  });

  it("builds executable React Query options with an isolated request override", async () => {
    const fetchImplementation = vi.fn<TestFetch>().mockResolvedValue(
      new Response("null", {
        headers: {
          "content-type": "application/json",
        },
        status: 200,
      }),
    );

    const queryClient = new QueryClient({
      defaultOptions: {
        queries: {
          retry: false,
        },
      },
    });

    const queryOptions = getHealthzControllerHealthCheckQueryOptions({
      request: {
        apiClient: {
          baseUrl: "https://wiki-request.example.test",
          fetch: fetchImplementation,
        },
      },
    });

    await queryClient.fetchQuery(queryOptions);

    expect(Array.from(queryOptions.queryKey)).toEqual(
      Array.from(getHealthzControllerHealthCheckQueryKey()),
    );
    expect(fetchImplementation).toHaveBeenCalledWith(
      new URL("https://wiki-request.example.test/healthz"),
      expect.objectContaining({
        method: "GET",
      }),
    );
  });
});
