import { describe, expect, it } from "bun:test";
import { Capability } from "@lootlog/schema/permissions";
import {
  activeEventTarget,
  isGuardLevelEligible,
  filterHeroesByLevel,
} from "./event-hero-visibility.js";

type Role = Parameters<typeof filterHeroesByLevel>[1][number];

function createRole(lvlRangeFrom = 1, lvlRangeTo = 500): Role {
  return {
    lvlRangeFrom,
    lvlRangeTo,
  };
}

describe("filterHeroesByLevel", () => {
  it("allows administrative users to see all heroes", () => {
    const heroes = [{ npcLvl: 50 }, { npcLvl: 300 }];

    expect(filterHeroesByLevel(heroes, [], [Capability.ADMIN])).toEqual(heroes);
  });

  it("keeps heroes with unknown level visible", () => {
    const heroes = [{ npcLvl: null }, { npcLvl: 0 }];

    expect(
      filterHeroesByLevel(
        heroes,
        [createRole()],
        [Capability.LOOTLOG_EVENTS_READ],
      ),
    ).toEqual(heroes);
  });

  it("filters heroes by role level range for regular users", () => {
    const heroes = [{ npcLvl: 120 }, { npcLvl: 320 }];

    expect(
      filterHeroesByLevel(
        heroes,
        [createRole(100, 200)],
        [Capability.LOOTLOG_EVENTS_READ],
      ),
    ).toEqual([{ npcLvl: 120 }]);
  });

  it("hides heroes when no role matches the level", () => {
    expect(
      filterHeroesByLevel(
        [{ npcLvl: 320 }],
        [createRole(100, 200)],
        [Capability.LOOTLOG_EVENTS_READ],
      ),
    ).toEqual([]);
  });
});

it("uses the current window’s unrestricted level range and regular credit while preserving upcoming settings", () => {
  const target = {
    guardMode: "AUTOMATIC",
    maxCharacterLevel: 100,
    firstSpawnPoints: 5,
    pointsMultiplier: 2,
    activeGuardMode: "ASSIGNED",
    activeMaxCharacterLevel: null,
    activeFirstSpawnPoints: null,
    activePointsMultiplier: 0,
  } as const;

  const current = activeEventTarget(target);
  expect(current).toMatchObject({
    guardMode: "ASSIGNED",
    firstSpawnPoints: null,
    pointsMultiplier: 0,
  });
  expect(isGuardLevelEligible(current, 120)).toBe(true);
  expect(isGuardLevelEligible(target, 120)).toBe(false);
});

it("applies game level limits only to ordinary heroes and honors organizer limits on both", () => {
  const ordinary = { npcType: "HERO", npcLvl: 40 };
  const event = { npcType: "EVENT_HERO", npcLvl: 40 };
  expect(isGuardLevelEligible(event, 300, 13)).toBe(true);
  expect(isGuardLevelEligible({ ...event, npcLvl: 300 }, 1)).toBe(true);
  expect(isGuardLevelEligible({ ...event, maxCharacterLevel: 299 }, 300)).toBe(
    false,
  );
  expect(isGuardLevelEligible(ordinary, 19, 13)).toBe(false);
  expect(isGuardLevelEligible(ordinary, 20, 13)).toBe(true);
  expect(isGuardLevelEligible(ordinary, 53, 13)).toBe(true);
  expect(isGuardLevelEligible(ordinary, 54, 13)).toBe(false);
});
