import { expect, it } from "vitest";
import { killTimeline } from "./kill-timeline";

it("keeps quiet days and counts only missing kills of the selected type, including tied peaks", () => {
  const timeline = {
    unit: "day" as const,
    untimedKills: 12,
    points: [
      { date: "2026-10-10", kills: 7, killsByType: { HERO: 3, TITAN: 4 } },
      { date: "2026-10-11", kills: 9, killsByType: { TITAN: 9 } },
      { date: "2026-10-12", kills: 3, killsByType: { HERO: 3 } },
    ],
  };

  const hero = killTimeline(timeline, "HERO", 8);
  expect(hero.points.map((point) => point.kills)).toEqual([3, 0, 3]);
  expect(hero.dates).toEqual(["2026-10-10", "2026-10-12"]);
  expect(hero.untimed).toBe(2);
  const all = killTimeline(timeline, undefined, 8);
  expect(all.peak).toBe(9);
  expect(all.untimed).toBe(12);
});
