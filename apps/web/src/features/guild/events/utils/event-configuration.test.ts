import { expect, it } from "vitest";
import { createEventOverview } from "@/lib/testing/event";
import { eventConfiguration } from "./event-configuration";

it("reuses configuration without carrying over the original schedule, map assignments or current window", () => {
  const hero = {
    id: "npc-1",
    npcName: "Boss",
    npcLvl: 70,
    npcId: null,
    npcIcon: null,
    guardMode: "AUTOMATIC" as const,
    activeGuardMode: "ASSIGNED" as const,
  };

  const event = createEventOverview({
    status: "DRAFT",
    name: "[Szablon] Wakacje",
    heroNpcs: [hero],
    basePointsPerKill: 2,
    startsAt: "2026-07-12T08:30:00Z",
    rulebookMarkdown: "Regulamin",
  });

  const map = {
    id: "event-map",
    mapName: "West",
    mapId: 15,
    locationId: "area",
    spotOverrides: [[4, 5]],
    assignedMembers: [
      { id: 1, userId: "guard", name: "Guard", avatar: null, roles: [] },
    ],
  };

  const layout = {
    id: event.id,
    heroNpcs: [
      {
        ...hero,
        locations: [{ id: "area", name: "Area", order: 0, maps: [map] }],
        maps: [],
      },
    ],
  };

  const copy = eventConfiguration(event, layout, true);
  expect(copy.name).toBe("Wakacje");
  expect(copy.basePointsPerKill).toBe(2);
  expect(copy).not.toHaveProperty("startsAt");
  expect(copy.targets[0]?.locations).toEqual([{ name: "Area", order: 0 }]);
  expect(copy.targets[0]?.maps).toEqual([
    {
      mapName: "West",
      mapId: 15,
      locationName: "Area",
      spotOverrides: [[4, 5]],
    },
  ]);
  expect(copy.targets[0]?.policy.guardMode).toBe("AUTOMATIC");
  expect(copy.targets[0]).not.toHaveProperty("activeGuardMode");
  const withoutScoring = eventConfiguration(event, layout, false);
  expect(withoutScoring).not.toHaveProperty("basePointsPerKill");
  expect(withoutScoring).not.toHaveProperty("rulebookMarkdown");
  expect(() =>
    eventConfiguration(event, { id: event.id, heroNpcs: [] }, true),
  ).toThrow("Event layout changed");
});
