import { describe, expect, it } from "bun:test";
import {
  getHeroRunState,
  getHeroRunVisits,
  upsertNewestHeroRun,
} from "./hero-runs.js";

const at = (minute: number) =>
  new Date(Date.UTC(2026, 11, 22, 12, minute)).toISOString();

const now = Date.parse(at(30));

const run = (endedAt: string | null, outcome: "EMPTY" | "KILLED" | null) => ({
  lastActivityAt: endedAt ?? at(20),
  endedAt,
  outcome,
});

describe("what the last run says about a hero", () => {
  it("warns about a fresh empty lap and lets the next one count after ten minutes", () => {
    expect(getHeroRunState(run(at(25), "EMPTY"), undefined, now).kind).toBe(
      "empty",
    );
    expect(getHeroRunState(run(at(20), "EMPTY"), undefined, now).kind).toBe(
      "stale",
    );
  });

  it("forgets the run once the hero was killed and a new respawn started", () => {
    const nextRespawn = { updatedAt: at(26) };

    expect(getHeroRunState(run(at(25), "EMPTY"), nextRespawn, now).kind).toBe(
      "none",
    );
    expect(getHeroRunState(run(at(26), "KILLED"), nextRespawn, now).kind).toBe(
      "none",
    );
  });

  it("treats a run nobody touched for fifteen minutes as interrupted", () => {
    expect(
      getHeroRunState(
        { lastActivityAt: at(14), endedAt: null, outcome: null },
        undefined,
        now,
      ).kind,
    ).toBe("stale");
    expect(
      getHeroRunState(
        { lastActivityAt: at(16), endedAt: null, outcome: null },
        undefined,
        now,
      ).kind,
    ).toBe("running");
  });
});

it("keeps the newest run when updates arrive out of order", () => {
  const base = { guildId: "g", world: "luvia", hero: { key: "zoons" } };
  const latest = { ...base, id: 2, revision: 3 };

  expect(
    upsertNewestHeroRun([latest], { ...base, id: 2, revision: 2 }),
  ).toEqual([latest]);
  expect(
    upsertNewestHeroRun([latest], { ...base, id: 1, revision: 9 }),
  ).toEqual([latest]);
});

it("keeps checked maps in reverse visit order when a runner leaves or their identity is missing", () => {
  const member = { memberId: 7, displayName: "Kora" };
  const members = [{ member, leftAt: at(23) }];

  const maps = [
    { mapId: 1, name: "Las", visitedAt: at(21), visitedById: 7 },
    { mapId: 2, name: "Gaj", visitedAt: null, visitedById: null },
    { mapId: 3, name: "Grota", visitedAt: at(22), visitedById: 8 },
  ];

  expect(getHeroRunVisits({ members, maps })).toEqual([
    { mapId: 3, name: "Grota", visitedAt: at(22), visitor: undefined },
    { mapId: 1, name: "Las", visitedAt: at(21), visitor: member },
  ]);
});
