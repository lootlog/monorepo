import { activeEventTarget } from "@lootlog/domain/event-hero-visibility";
import { describe, expect, it } from "vitest";
import type { EventMap } from "@/lib/api/event-types";
import { getMapOccupancy } from "./map-status";

const NOW = Date.parse("2026-08-12T12:00:00Z");

const minutesAgo = (minutes: number) =>
  new Date(NOW - minutes * 60_000).toISOString();

const map: EventMap = {
  locationId: "location-1",
  id: "map-1",
  mapId: 2354,
  mapName: "Sala Mroźnych Szeptów",
  assignedMembers: [{ id: 8112, userId: "user-1", name: "Wild", avatar: null }],
};

const player = {
  name: "Wild",
  accountId: "1",
  characterId: "1",
  world: "Fobos",
  icon: "",
  lvl: 300,
  prof: "w",
  sessionId: "1",
  updatedAt: 1,
  isAfk: false,
  mapId: map.mapId,
  mapName: map.mapName,
};

const visit = (minutes: number) => ({
  mapId: map.id,
  memberId: 7,
  memberName: "Runner",
  at: minutesAgo(minutes),
});

describe("map occupancy", () => {
  it.each(["AUTOMATIC", "ACTIVE_ASSIGNED"] as const)(
    "counts only eligible characters as guards in %s mode",
    (guardMode) => {
      const policy = { guardMode, npcType: "HERO" as const, npcLvl: 300 };
      const visitors = [{ ...player, lvl: 1 }];
      const presenceData = new Map([["user-1", visitors]]);

      const read = () =>
        getMapOccupancy({ map, policy, presenceData, now: NOW });

      expect(read()).toEqual({ state: "EMPTY" });
      visitors.push({ ...player, isAfk: true });
      expect(read()).toEqual({ state: "EMPTY", afk: "Wild" });
      visitors.push(player);
      expect(read()).toEqual({ state: "GUARDED", name: "Wild" });
    },
  );

  it("applies the level limits of the current window", () => {
    const policy = activeEventTarget({
      guardMode: "ASSIGNED" as const,
      activeGuardMode: "ACTIVE_ASSIGNED" as const,
      activeMaxCharacterLevel: 200,
      npcType: "EVENT_HERO" as const,
      npcLvl: 40,
    });

    const presenceData = new Map([["user-1", [player]]]);

    expect(getMapOccupancy({ map, policy, presenceData, now: NOW }).state).toBe(
      "EMPTY",
    );
  });

  it("does not take a player on another map with the same name for a guard", () => {
    const presenceData = new Map([["user-1", [{ ...player, mapId: 1234 }]]]);

    expect(getMapOccupancy({ map, presenceData, now: NOW }).state).toBe(
      "EMPTY",
    );
  });

  it("treats a map as checked until the target's check expires, then as empty since the last visit", () => {
    const policy = { patrolFreshMinutes: 5, npcLvl: 300 };

    const read = (minutes: number) =>
      getMapOccupancy({
        map,
        policy,
        presenceData: new Map(),
        visit: visit(minutes),
        now: NOW,
      });

    expect(read(4)).toEqual({
      state: "CHECKED",
      name: "Runner",
      at: minutesAgo(4),
    });
    expect(read(5)).toEqual({
      state: "EMPTY",
      at: minutesAgo(5),
      name: "Runner",
    });
  });

  it("claims emptiness without presence only when nobody signed up", () => {
    expect(getMapOccupancy({ map, now: NOW }).state).toBe("UNKNOWN");
    expect(
      getMapOccupancy({ map: { ...map, assignedMembers: [] }, now: NOW }).state,
    ).toBe("EMPTY");
  });
});
