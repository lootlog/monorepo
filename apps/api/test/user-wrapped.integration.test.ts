import { afterAll, beforeEach, describe, expect, it } from "bun:test";
import type { WrappedOnline, WrappedPvp } from "@lootlog/schema/wrapped";
import { inArray } from "drizzle-orm";
import { Effect, ManagedRuntime, type Duration } from "effect";
import { TestClock } from "effect/testing";
import type { UserWrappedPayload } from "../src/contracts/loots/wrapped-schemas.js";
import {
  ApiDatabase,
  ApiDatabaseLive,
} from "../src/database/drizzle/database.js";
import { userWrappedTable } from "../src/database/drizzle/user.schema.js";
import {
  makeSharedWrappedReader,
  makeUserWrappedOperations,
} from "../src/wrapped/user-wrapped-operations.js";
import type {
  ComputedUserWrapped,
  SettledWrappedSections,
  WrappedSectionName,
} from "../src/wrapped/user-wrapped.js";

const ENDED_YEAR = 2025;

const runtime = ManagedRuntime.make(ApiDatabaseLive);

const owner = { userId: "user-wrapped-owner", discordId: "discord-wrapped" };

const online: WrappedOnline = {
  trackedSince: "2025-01-01T00:00:00.000Z",
  minutes: 600,
  activeDays: 10,
  longestDayStreak: 3,
  longestSessionMinutes: 120,
  latestLogout: "03:10",
  minutesByHour: Array.from({ length: 24 }, () => 25),
  minutesByWeekday: Array.from({ length: 7 }, () => 85),
  worlds: [{ world: "tempest", minutes: 600 }],
};

const pvp: WrappedPvp = {
  battles: 5,
  wins: 3,
  losses: 2,
  longestWinStreak: 2,
  damageDealt: 1000,
  criticalHits: 4,
  evasions: 1,
  blocks: 0,
  nemesis: null,
  favouriteVictim: null,
  giantSlain: null,
  legendaryBonuses: [],
};

const payloadWith = (
  sections: Pick<UserWrappedPayload, WrappedSectionName>,
): UserWrappedPayload => ({
  year: ENDED_YEAR,
  character: null,
  loots: {
    total: 0,
    unique: 0,
    heroic: 0,
    legends: 0,
    bestDay: null,
    bestMonth: null,
    luckyWeekday: null,
    luckyHour: null,
    firstLegend: null,
    lastLegend: null,
    richestFight: null,
    longestDrought: null,
    luckyNpc: null,
    luckyMap: null,
    legendsCaught: 0,
    legendsToOthers: 0,
    topTaker: null,
    rarestLegends: [],
    legendRank: null,
    lootlogLegends: 0,
    organizationLegendRank: null,
  },
  roster: { characterCount: 0, characters: [], forgotten: null, worlds: [] },
  kills: {
    trackedSince: null,
    total: 0,
    byType: [],
    distinctNpcs: 0,
    months: [],
    recordDay: null,
    recordHour: null,
    longestMarathonHours: 0,
    longestDayStreak: 0,
    unluckiestNpc: null,
    topNpcs: [],
    characters: [],
  },
  people: { distinct: 0, crew: [], bestDuo: null },
  ...sections,
});

const operationsWith = async (
  answers: ReadonlyArray<ComputedUserWrapped>,
  started: Promise<void> = Promise.resolve(),
) => {
  const asked: SettledWrappedSections[] = [];

  const operations = makeUserWrappedOperations(
    await runtime.runPromise(Effect.flatMap(ApiDatabase, Effect.succeed)),
    (_caller, _year, settled) =>
      Effect.promise(async () => {
        const answer = answers[asked.length];

        asked.push(settled);
        await started;

        if (!answer) throw new Error("Unexpected year in review computation");

        return answer;
      }),
  );

  return {
    asked,
    get: operations.get(owner, ENDED_YEAR),
    title: operations.title(owner, ENDED_YEAR),
  };
};

describe("User year in review against migrated PostgreSQL", () => {
  beforeEach(async () => {
    await runtime.runPromise(
      Effect.flatMap(ApiDatabase, (database) =>
        database
          .delete(userWrappedTable)
          .where(inArray(userWrappedTable.userId, [owner.userId])),
      ),
    );
  });
  afterAll(async () => {
    await runtime.dispose();
  });

  it("asks again for a section its owner did not answer, keeps sections settled after the year ended and stops a day after it", async () => {
    const wrapped = await operationsWith([
      {
        payload: payloadWith({ pvp: null, online }),
        unavailableSections: ["pvp"],
      },
      { payload: payloadWith({ pvp, online }), unavailableSections: [] },
      { payload: payloadWith({ pvp, online }), unavailableSections: [] },
    ]);

    const readAfter = (wait: Duration.Input) =>
      Effect.andThen(TestClock.adjust(wait), wrapped.get);

    await runtime.runPromise(
      Effect.gen(function* () {
        yield* TestClock.setTime(Date.parse("2026-01-01T12:00:00.000Z"));

        expect((yield* wrapped.get).pvp).toBeNull();
        expect((yield* readAfter("30 minutes")).pvp).toBeNull();
        expect(wrapped.asked).toEqual([{}]);

        expect((yield* readAfter("2 hours")).pvp).toEqual(pvp);
        expect(wrapped.asked).toEqual([{}, { online }]);

        yield* readAfter("25 hours");
        expect(wrapped.asked).toEqual([{}, { online }, { pvp, online }]);

        const final = yield* readAfter("400 days");

        expect(final.computedAt).toBe("2026-01-02T15:30:00.000Z");
        expect(wrapped.asked).toHaveLength(3);
      }).pipe(Effect.provide(TestClock.layer())),
    );
  });

  it("keeps a shared link readable when its result was stored before legend rarity, ranks and the roster existed", async () => {
    const {
      rarestLegends: _rarestLegends,
      legendRank: _legendRank,
      organizationLegendRank: _organizationLegendRank,
      ...lootsBefore
    } = payloadWith({ pvp, online }).loots;

    const { roster: _roster, ...payloadBefore } = payloadWith({ pvp, online });

    const shared = await runtime.runPromise(
      Effect.gen(function* () {
        const database = yield* ApiDatabase;

        yield* database.insert(userWrappedTable).values({
          userId: owner.userId,
          year: ENDED_YEAR,
          payload: {
            ...payloadBefore,
            loots: lootsBefore,
            unavailableSections: [],
          },
          title: "wanderer",
          shareToken: "shared-before-legend-ranks",
          computedAt: new Date("2026-01-03T00:00:00.000Z"),
        });

        return yield* makeSharedWrappedReader(database)(
          "shared-before-legend-ranks",
        );
      }),
    );

    expect(shared.payload.pvp).toEqual(pvp);
    expect(shared.payload.loots.rarestLegends).toEqual([]);
    expect(shared.payload.loots.legendRank).toBeNull();
    expect(shared.payload.loots.organizationLegendRank).toBeNull();
    expect(shared.payload.roster.characters).toEqual([]);
  });

  it("reads the stored title without ever computing the year in review", async () => {
    const wrapped = await operationsWith([
      { payload: payloadWith({ pvp, online }), unavailableSections: [] },
    ]);

    expect(await runtime.runPromise(wrapped.title)).toEqual({ title: null });
    expect(wrapped.asked).toHaveLength(0);

    const computed = await runtime.runPromise(wrapped.get);

    expect(await runtime.runPromise(wrapped.title)).toEqual({
      title: computed.title,
    });
    expect(wrapped.asked).toHaveLength(1);
  });

  it("computes once when several first reads arrive together", async () => {
    const { promise: started, resolve: start } = Promise.withResolvers<void>();

    const wrapped = await operationsWith(
      [
        {
          payload: payloadWith({ pvp: null, online: null }),
          unavailableSections: [],
        },
      ],
      started,
    );

    const reads = [
      runtime.runPromise(wrapped.get),
      runtime.runPromise(wrapped.get),
      runtime.runPromise(wrapped.get),
    ];

    start();

    const responses = await Promise.all(reads);

    expect(wrapped.asked).toHaveLength(1);
    expect(new Set(responses.map((response) => response.computedAt)).size).toBe(
      1,
    );
  });
});
