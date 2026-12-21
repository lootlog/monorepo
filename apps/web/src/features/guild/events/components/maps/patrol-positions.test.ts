import { it, expect } from "vitest";
import { patrolPositions } from "./patrol-positions";
import type { PlayerPresence } from "@/lib/gateway-client";

const player: PlayerPresence = {
  userId: "internal",
  name: "Scout",
  mapId: 8,
  x: 0,
  y: 6,
  world: "Aldous",
  sessionId: "live",
  characterId: "character",
  accountId: "account",
  lvl: 30,
  icon: "",
  prof: "w",
  isAfk: false,
  updatedAt: 10,
};

it("shows only the running character or a member assigned by Discord identity who shared coordinates on this map", () => {
  const presence = new Map([
    [
      "discord",
      [
        player,
        { ...player, name: "Alt" },
        { ...player, world: "Other" },
        { ...player, mapId: 9 },
        { ...player, x: undefined },
        { ...player, isAfk: true },
      ],
    ],
    ["other", [{ ...player, userId: "discord" }]],
    [
      "assigned",
      [{ ...player, userId: "internal-2", sessionId: "second", name: "Guard" }],
    ],
  ]);

  const positions = patrolPositions(
    {
      mapId: 8,
      assignedMembers: [{ id: 2, userId: "assigned", name: "Discord guard" }],
    },
    "Aldous",
    presence,
    [{ userId: "internal", name: "Scout", kind: "runner" }],
  );

  expect(positions).toEqual([
    { id: "live", name: "Scout", x: 0, y: 6 },
    { id: "second", name: "Guard", x: 0, y: 6 },
  ]);
});
