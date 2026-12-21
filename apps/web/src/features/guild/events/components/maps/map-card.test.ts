import { activeEventTarget } from "@lootlog/domain/event-hero-visibility";
import { describe, expect, it } from "vitest";
import type { EventMap } from "@/lib/api/event-types";
import { getMapStatus } from "./map-status";

const assignedMap: EventMap = {
  locationId: "location-1",
  id: "map-1",
  mapId: 2354,
  mapName: "Sala Mroźnych Szeptów",
  assignedMembers: [
    {
      id: 8112,
      userId: "user-1",
      name: "Wild",
      avatar: null,
    },
  ],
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
  mapId: assignedMap.mapId,
  mapName: assignedMap.mapName,
};

describe("map card status", () => {
  it.each(["AUTOMATIC", "ACTIVE_ASSIGNED"] as const)(
    "counts only eligible characters on the map in %s mode",
    (guardMode) => {
      const policy = { guardMode, npcType: "HERO" as const, npcLvl: 300 };

      const map =
        guardMode === "AUTOMATIC"
          ? { ...assignedMap, assignedMembers: [] }
          : assignedMap;

      const visitors = [{ ...player, lvl: 1 }];
      const presence = new Map([["user-1", visitors]]);
      expect(getMapStatus(map, presence, policy)).toBe("ASSIGNED_ABSENT");
      expect(
        getMapStatus(map, presence, { ...policy, npcType: "EVENT_HERO" }),
      ).toBe("ASSIGNED_PRESENT");
      visitors.push({ ...player, isAfk: true });
      expect(getMapStatus(map, presence, policy)).toBe("ASSIGNED_AFK");
      visitors.push(player);
      expect(getMapStatus(map, presence, policy)).toBe("ASSIGNED_PRESENT");
    },
  );

  it("uses the current window's volunteer limits and exempts classic assignments", () => {
    const policy = activeEventTarget({
      guardMode: "ASSIGNED" as const,
      activeGuardMode: "ACTIVE_ASSIGNED" as const,
      activeMaxCharacterLevel: 200,
      npcType: "EVENT_HERO" as const,
      npcLvl: 40,
    });

    const presence = new Map([["user-1", [player]]]);
    expect(getMapStatus(assignedMap, presence, policy)).toBe("ASSIGNED_ABSENT");
    expect(
      getMapStatus(assignedMap, presence, { ...policy, guardMode: "ASSIGNED" }),
    ).toBe("ASSIGNED_PRESENT");
  });

  it("does not mark a volunteer as present for a passer-by or a different map with the same name", () => {
    const presence = new Map([
      ["user-2", [player]],
      ["user-1", [{ ...player, mapId: 1234 }]],
    ]);

    expect(getMapStatus(assignedMap, presence)).toBe("ASSIGNED_ABSENT");
    presence.set("user-1", [player]);
    expect(getMapStatus(assignedMap, presence)).toBe("ASSIGNED_PRESENT");
  });
  it("treats an assigned map without present players as absent", () => {
    expect(getMapStatus(assignedMap, new Map())).toBe("ASSIGNED_ABSENT");
  });

  it("reports unknown presence when presence data is unavailable", () => {
    expect(getMapStatus(assignedMap)).toBe("ASSIGNED_UNKNOWN");
  });

  it("treats a map without assigned members as unassigned", () => {
    expect(
      getMapStatus({ ...assignedMap, assignedMembers: [] }, new Map()),
    ).toBe("UNASSIGNED");
  });
});
