import { describe, expect, it, vi } from "bun:test";
import { applicationErrorStatusOrUndefined } from "@lootlog/protocol/http/errors";
import { Effect, Schema } from "effect";
import { httpClientFromResponses } from "../../test/http-fixtures.js";
import {
  makeReservationCatalogAdapter,
  type ReservationCatalogCache,
} from "./reservation-catalog.adapter.js";

const makeHttpClient = (status: number, payload: Schema.Json) =>
  httpClientFromResponses(() =>
    Effect.succeed(Response.json(payload, { status })),
  );

const emptyCache = (): ReservationCatalogCache => ({
  getJson: () => Effect.succeed(null),
  setJson: vi.fn(() => Effect.undefined),
});

const cacheWith = (value: Schema.Json): ReservationCatalogCache => ({
  getJson: (_key, schema) =>
    Effect.sync(() => Schema.decodeSync(schema)(value)),
  setJson: vi.fn(() => Effect.undefined),
});

describe("reservation catalog Effect adapter", () => {
  it("reads the normalized catalog representation written to the cache", async () => {
    const cachedSpots = [
      {
        id: "titan-a",
        name: "Titan A",
        level: 120,
        images: ["a.webp"],
        maps: ["map-a"],
      },
    ];

    const adapter = makeReservationCatalogAdapter({
      cache: cacheWith(cachedSpots),
      httpClient: makeHttpClient(500, null),
      url: "http://catalog.test/cards",
    });

    expect(await Effect.runPromise(adapter.getSpots)).toEqual(cachedSpots);
  });

  it("rejects an invalid cached catalog instead of trusting its shape", async () => {
    const adapter = makeReservationCatalogAdapter({
      cache: cacheWith([{ id: "titan-a", name: "Titan A", level: -1 }]),
      httpClient: makeHttpClient(500, null),
      url: "http://catalog.test/cards",
    });

    await expect(Effect.runPromise(adapter.getSpots)).rejects.toThrow();
  });

  it("fetches, normalizes and caches the established payload", async () => {
    const cache = emptyCache();

    const adapter = makeReservationCatalogAdapter({
      cache,
      httpClient: makeHttpClient(200, {
        data: {
          "Titan A": {
            lvl: "120",
            images: ["a.webp"],
            maps: ["map-a"],
          },
          "Titan  A": [
            { lvl: -1, images: "invalid", maps: [] },
            { lvl: 130, images: ["b.webp"], maps: ["map-b"] },
          ],
        },
      }),
      url: "http://catalog.test/cards",
    });

    expect(await Effect.runPromise(adapter.getSpots)).toEqual([
      {
        id: "titan-a",
        name: "Titan A",
        level: 130,
        images: ["a.webp", "b.webp"],
        maps: ["map-a", "map-b"],
      },
    ]);
    expect(cache.setJson).toHaveBeenCalledTimes(1);
  });

  it("fails closed on a non-success catalog response", async () => {
    const adapter = makeReservationCatalogAdapter({
      cache: emptyCache(),
      httpClient: makeHttpClient(502, null),
      url: "http://catalog.test/cards",
    });

    const failure = await Effect.runPromise(Effect.flip(adapter.getSpots));

    expect(applicationErrorStatusOrUndefined(failure)).toBe(503);
    expect(failure.body.code).toBe("RESERVATION_CATALOG_UNAVAILABLE");
  });
});
