import { expect, test } from "bun:test";
import { classifyItem } from "./item-classification.js";

const OBRACZKA_PRZEBIEGLOSCI = 28786;

test("an item the game labels with its event is an event item on every game version", () => {
  expect(
    classifyItem({
      id: 1,
      gameVersion: "en",
      stat: "etiquette=Halloween 2026 r.;rarity=common",
    }),
  ).toEqual({ event: true, retired: false });
});

test("an old event item the game does not label is an event item by its classification", () => {
  expect(
    classifyItem({
      id: OBRACZKA_PRZEBIEGLOSCI,
      gameVersion: "pl",
      stat: "lvl=290;rarity=legendary",
    }),
  ).toEqual({ event: true, retired: false });
});

test("the classification covers the Polish game only", () => {
  expect(
    classifyItem({
      id: OBRACZKA_PRZEBIEGLOSCI,
      gameVersion: "en",
      stat: "lvl=290;rarity=legendary",
    }),
  ).toEqual({ event: false, retired: false });
});
