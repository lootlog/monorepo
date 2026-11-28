import { describe, expect, it } from "bun:test";
import { Effect } from "effect";
import type { UserWrappedPayload } from "#src/contracts/loots/wrapped-schemas";
import { makeWrappedCard } from "./wrapped-card.js";

const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71]);

const payload: UserWrappedPayload = {
  year: 2026,
  character: { name: "Żółć <Gęślą>", icon: null, world: "luvia" },
  loots: {
    total: 12843,
    unique: 0,
    heroic: 0,
    legends: 37,
    bestDay: null,
    bestMonth: null,
    luckyWeekday: null,
    luckyHour: null,
    firstLegend: null,
    lastLegend: null,
    doubleHit: null,
    longestDrought: null,
    luckyNpc: null,
    luckyMap: null,
    legendsCaught: 0,
    legendsToOthers: 0,
    topTaker: null,
  },
  kills: {
    trackedSince: null,
    total: 284519,
    byType: [],
    distinctNpcs: 0,
    months: [],
    recordDay: null,
    recordHour: null,
    longestMarathonHours: 0,
    longestDayStreak: 0,
    unluckiestNpc: null,
    characters: [],
  },
  people: { distinct: 0, crew: [], bestDuo: null },
  pvp: null,
  online: null,
};

const shared = {
  payload,
  title: "wanderer" as const,
  style: null,
  computedAt: new Date("2026-12-20T10:00:00.000Z"),
};

describe("wrapped card", () => {
  it("still draws the card when the cache is unavailable", async () => {
    const card = makeWrappedCard({
      read: () => Effect.succeed(shared),
      cache: {
        get: () => Effect.fail("redis down"),
        set: () => Effect.fail("redis down"),
      },
    });

    const image = await Effect.runPromise(card("token"));

    expect(image.subarray(0, 4)).toEqual(PNG_SIGNATURE);
  });

  it("draws a recomputed year instead of serving the previous image", async () => {
    const stored = new Map<string, string>();
    let current = shared;

    const card = makeWrappedCard({
      read: () => Effect.succeed(current),
      cache: {
        get: (key) => Effect.succeed(stored.get(key) ?? null),
        set: (key, value) => Effect.sync(() => stored.set(key, value)),
      },
    });

    const first = await Effect.runPromise(card("token"));

    current = {
      ...shared,
      payload: { ...payload, loots: { ...payload.loots, total: 99999 } },
      computedAt: new Date("2026-12-21T10:00:00.000Z"),
    };

    const second = await Effect.runPromise(card("token"));

    expect(second.equals(first)).toBe(false);
    expect(await Effect.runPromise(card("token"))).toEqual(second);
  });
});
