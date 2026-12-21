import { EffectDrizzleQueryError } from "drizzle-orm/effect-core/errors";
import { Effect } from "effect";
import { describe, expect, it, mock } from "bun:test";
import { makeEventSummary } from "#src/events/monitoring/event-summary.service";
import type { EventSummaryStore } from "#src/events/monitoring/event-summary.repository";
import { createMemberFixture } from "../../../test/organization-fixtures.js";

const makeStore = (
  overrides: Partial<EventSummaryStore> = {},
): EventSummaryStore => ({
  findMaps: () => Effect.succeed([]),
  findPresenceLogs: () => Effect.succeed([]),
  findGaps: () => Effect.succeed([]),
  saveSummary: () => Effect.succeed({ deletedLogs: 0, deletedGaps: 0 }),
  ...overrides,
});

describe("EventSummary", () => {
  it("counts overlapping guards once per map and rounds only after merging intervals", async () => {
    const windowOpenedAt = new Date(10_000);
    const windowClosedAt = new Date(20_000);
    const member = createMemberFixture();
    const secondMember = createMemberFixture({ id: 2, userId: "user-2" });

    const saveSummary = mock<EventSummaryStore["saveSummary"]>(() =>
      Effect.succeed({ deletedLogs: 0, deletedGaps: 0 }),
    );

    const summary = makeEventSummary(
      makeStore({
        findMaps: () =>
          Effect.succeed([
            {
              id: "map-1",
              mapId: 1,
              mapName: "Map",
              createdAt: new Date(0),
              retiredAt: null,
            },
            {
              id: "map-2",
              mapId: 2,
              mapName: "Empty",
              createdAt: new Date(0),
              retiredAt: null,
            },
          ]),
        findPresenceLogs: () =>
          Effect.succeed([
            {
              id: "before-window",
              mapId: "map-1",
              memberId: member.id,
              member,
              sessionId: "known",
              characterId: null,
              eligible: true,
              isAfk: false,
              startedAt: new Date(0),
              endedAt: new Date(12_600),
            },
            {
              id: "within-window",
              mapId: "map-1",
              memberId: member.id,
              member,
              sessionId: "known",
              characterId: null,
              eligible: true,
              isAfk: false,
              startedAt: new Date(12_600),
              endedAt: new Date(14_200),
            },
            {
              id: "open-afk",
              mapId: "map-1",
              memberId: member.id,
              member,
              sessionId: "known",
              characterId: null,
              eligible: true,
              isAfk: true,
              startedAt: new Date(14_200),
              endedAt: null,
            },
            {
              id: "after-window",
              mapId: "map-1",
              memberId: secondMember.id,
              member: secondMember,
              sessionId: "known",
              characterId: null,
              eligible: true,
              isAfk: false,
              startedAt: new Date(10_000),
              endedAt: new Date(25_000),
            },
          ]),
        saveSummary,
      }),
    );

    await Effect.runPromise(
      summary.createWindowSummary(
        "hero-1",
        "kill-1",
        windowOpenedAt,
        windowClosedAt,
        windowOpenedAt,
        windowClosedAt,
        false,
      ),
    );

    expect(saveSummary.mock.calls[0]?.[0].data).toMatchObject({
      totalWindowSeconds: 10,
      totalCoverageSeconds: 10,
      coveragePercentage: 50,
      memberStats: [
        { memberId: 1, timeSeconds: 10, afkSeconds: 6, afkPercentage: 58 },
        { memberId: 2, timeSeconds: 10, afkSeconds: 0, afkPercentage: 0 },
      ],
      mapStats: [
        {
          mapId: "map-1",
          coverageSeconds: 10,
          gapSeconds: 0,
          activeMsByHour: [10000],
        },
        { mapId: "map-2", coverageSeconds: 0, gapSeconds: 0 },
      ],
    });
  });

  it("does not persist an empty hero window", async () => {
    const saveSummary = mock(() =>
      Effect.succeed({ deletedLogs: 0, deletedGaps: 0 }),
    );

    const summary = makeEventSummary(makeStore({ saveSummary }));

    await Effect.runPromise(
      summary.createWindowSummary(
        "hero-1",
        null,
        new Date("2026-01-01T10:00:00.000Z"),
        new Date("2026-01-01T11:00:00.000Z"),
        new Date("2026-01-01T10:00:00.000Z"),
        new Date("2026-01-01T11:00:00.000Z"),
        false,
      ),
    );

    expect(saveSummary).not.toHaveBeenCalled();
  });

  it("propagates a typed store failure without persisting partial state", async () => {
    const failure = new EffectDrizzleQueryError({
      query: "SELECT",
      params: [],
      cause: new Error("database unavailable"),
    });

    const summary = makeEventSummary(
      makeStore({ findMaps: () => Effect.fail(failure) }),
    );

    await expect(
      Effect.runPromise(
        summary.createWindowSummary(
          "hero-1",
          "kill-1",
          new Date("2026-01-01T10:00:00.000Z"),
          new Date("2026-01-01T11:00:00.000Z"),
          new Date("2026-01-01T10:00:00.000Z"),
          new Date("2026-01-01T11:00:00.000Z"),
          false,
        ),
      ),
    ).rejects.toBe(failure);
  });
});
