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

describe("map card status", () => {
  it("does not mark a volunteer as present for a passer-by or a different map with the same name", () => {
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
