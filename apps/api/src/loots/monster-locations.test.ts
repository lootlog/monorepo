import { expect, test } from "bun:test";
import { toMonsterLocations } from "./monster-locations.js";

const fights = (map: string, count: number) => ({
  gameVersion: "pl" as const,
  name: "Złoty Roger",
  type: "COLOSSUS",
  map,
  fights: count,
});

test("leaves out the maps players only carry a monster's loot to", () => {
  expect(
    toMonsterLocations([
      fights("Tuzmer", 23),
      fights("Kryjówka Złotego Rogera", 972),
      fights("Ruchome Piaski", 5),
    ]),
  ).toEqual([
    {
      gameVersion: "pl",
      name: "Złoty Roger",
      type: "COLOSSUS",
      locations: [
        { map: "Kryjówka Złotego Rogera", share: 0.97, tiles: [] },
        { map: "Tuzmer", share: 0.02, tiles: [] },
      ],
    },
  ]);
});

test("lists each monster of an edition, name and type apart", () => {
  const monsters = toMonsterLocations([
    fights("Kryjówka Złotego Rogera", 10),
    { ...fights("Ruchome Piaski", 10), type: "HERO" },
    { ...fights("Shifting Sands", 10), gameVersion: "en", type: "HERO" },
  ]);

  expect(
    monsters.map(({ gameVersion, type, locations }) => [
      gameVersion,
      type,
      locations,
    ]),
  ).toEqual([
    [
      "pl",
      "COLOSSUS",
      [{ map: "Kryjówka Złotego Rogera", share: 1, tiles: [] }],
    ],
    ["pl", "HERO", [{ map: "Ruchome Piaski", share: 1, tiles: [] }]],
    ["en", "HERO", [{ map: "Shifting Sands", share: 1, tiles: [] }]],
  ]);
});

test("leaves out a tile a client reported on the wrong map", () => {
  const tile = (map: string, x: number, y: number, reports: number) => ({
    gameVersion: "pl" as const,
    name: "Negthotep Czarny Kapłan",
    mapId: map === "Pustynne Katakumby - sala 5" ? 3033 : 3042,
    map,
    x,
    y,
    reports,
  });

  const [monster] = toMonsterLocations(
    [
      {
        ...fights("Pustynne Katakumby - sala 5", 11),
        name: "Negthotep Czarny Kapłan",
        type: "HERO",
      },
      {
        ...fights("Pustynne Katakumby - Wschodni Tunel Jaźni", 8),
        name: "Negthotep Czarny Kapłan",
        type: "HERO",
      },
    ],
    [
      tile("Pustynne Katakumby - sala 5", 83, 28, 603),
      tile("Pustynne Katakumby - sala 5", 46, 16, 702),
      tile("Pustynne Katakumby - Wschodni Tunel Jaźni", 61, 42, 722),
      tile("Pustynne Katakumby - Wschodni Tunel Jaźni", 83, 28, 1),
    ],
  );

  expect(monster?.locations.map(({ map, tiles }) => [map, tiles])).toEqual([
    [
      "Pustynne Katakumby - sala 5",
      [
        { x: 46, y: 16 },
        { x: 83, y: 28 },
      ],
    ],
    ["Pustynne Katakumby - Wschodni Tunel Jaźni", [{ x: 61, y: 42 }]],
  ]);
});
