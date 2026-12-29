import { describe, expect, it } from "bun:test";
import {
  getHeroRunState,
  isHeroRunResumable,
  getHeroRunVisits,
  upsertNewestHeroRun,
} from "./hero-runs.js";

const at = (minute: number) =>
  new Date(Date.UTC(2026, 11, 22, 12, minute)).toISOString();

const now = Date.parse(at(30));

const run = (endedAt: string | null, outcome: "EMPTY" | "KILLED" | null) => ({
  startedAt: at(15),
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
    expect(
      getHeroRunState(
        { ...run(null, null), lastActivityAt: at(27) },
        nextRespawn,
        now,
      ).kind,
    ).toBe("none");
    expect(
      getHeroRunState(
        { ...run(null, null), startedAt: at(26), lastActivityAt: at(26) },
        nextRespawn,
        now,
      ).kind,
    ).toBe("running");
    expect(getHeroRunState(run(at(26), "KILLED"), undefined, now).kind).toBe(
      "none",
    );
  });

  it("treats a run nobody touched for fifteen minutes as interrupted", () => {
    const maps = [
      { mapId: 7, visitedAt: at(15), visitedById: 42 },
      { mapId: 8, visitedAt: null, visitedById: null },
    ];

    const idle = { ...run(null, null), lastActivityAt: at(15), maps };

    const settled = getHeroRunState(idle, undefined, now);
    expect(settled.kind !== "none" && isHeroRunResumable(settled.run)).toBe(
      true,
    );
    expect(settled).toMatchObject({
      kind: "stale",
      run: { ...idle, endedAt: at(15), outcome: "INTERRUPTED" },
    });
    expect(
      getHeroRunState({ ...idle, lastActivityAt: at(16) }, undefined, now).kind,
    ).toBe("running");
  });
});

it("keeps the newest run when updates arrive out of order", () => {
  const base = { guildId: "g", world: "luvia", hero: { key: "zoons" } };
  const latest = { ...base, id: 2, revision: 3 };

  const otherWorld = { ...base, world: "tempest", id: 3, revision: 1 };
  const otherOrganization = { ...base, guildId: "other", id: 4, revision: 1 };

  expect(
    upsertNewestHeroRun(
      [otherWorld, otherOrganization, { ...latest, revision: 2 }],
      latest,
    ),
  ).toEqual([otherWorld, otherOrganization, latest]);
  expect(upsertNewestHeroRun([latest], { ...latest })).toEqual([latest]);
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
