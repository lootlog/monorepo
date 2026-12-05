import { expect, it } from "bun:test";
import { summarizeWrappedPvp, type WrappedDuel } from "./wrapped-pvp.js";

const noTotals: WrappedDuel["totals"] = {
  damageDealt: 0,
  criticalHits: 0,
  evasions: 0,
  blocks: 0,
  verycrit: 0,
  curse: 0,
  lastheal: 0,
  holytouch: 0,
  glare: 0,
  cleanse: 0,
  anguish: 0,
};

const duel = (
  outcome: "won" | "lost" | "fled" | "draw",
  overrides: Partial<WrappedDuel> = {},
): WrappedDuel => ({
  world: "tempest",
  fled: outcome === "fled",
  won: outcome === "won",
  lost: outcome === "lost",
  level: 100,
  opponentId: "rival",
  opponentName: "Rival",
  opponentLevel: 100,
  totals: noTotals,
  ...overrides,
});

it("keeps a win streak across a fled battle and ends it on a draw or loss", () => {
  const summary = summarizeWrappedPvp([
    duel("won"),
    duel("won"),
    duel("fled"),
    duel("won"),
    duel("draw"),
    duel("won"),
    duel("lost"),
  ]);

  expect(summary).toMatchObject({
    battles: 7,
    wins: 4,
    losses: 1,
    longestWinStreak: 3,
  });
});

it("counts a renamed opponent as one player under the latest name", () => {
  const summary = summarizeWrappedPvp([
    duel("lost", { opponentId: "a", opponentName: "Old name" }),
    duel("lost", { opponentId: "b", opponentName: "Other" }),
    duel("won", { opponentId: "b", opponentName: "Other" }),
    duel("lost", { opponentId: "a", opponentName: "New name" }),
  ]);

  expect(summary.nemesis).toEqual({ name: "New name", losses: 2 });
  expect(summary.favouriteVictim).toEqual({ name: "Other", wins: 1 });
});

it("counts the same character id on two worlds as two players", () => {
  const summary = summarizeWrappedPvp([
    duel("lost", { world: "tempest", opponentName: "Here" }),
    duel("lost", { world: "tempest", opponentName: "Here" }),
    duel("lost", { world: "narwhals", opponentName: "There" }),
    duel("lost", { world: "narwhals", opponentName: "There" }),
    duel("lost", { world: "narwhals", opponentName: "There" }),
  ]);

  expect(summary.nemesis).toEqual({ name: "There", losses: 3 });
});

it("names the giant only from wins against a higher level", () => {
  const summary = summarizeWrappedPvp([
    duel("lost", { opponentName: "Unbeaten", opponentLevel: 300 }),
    duel("won", { opponentName: "Giant", opponentLevel: 140 }),
    duel("won", { opponentName: "Taller", opponentLevel: 120 }),
    duel("won", { opponentName: "Smaller", opponentLevel: 20 }),
  ]);

  expect(summary.giantSlain).toEqual({ name: "Giant", levelGap: 40 });
  expect(summarizeWrappedPvp([duel("won")]).giantSlain).toBeNull();
});

it("lists only triggered legendary bonuses, most frequent first", () => {
  const summary = summarizeWrappedPvp([
    duel("won", { totals: { ...noTotals, curse: 1, glare: 2 } }),
    duel("lost", { totals: { ...noTotals, glare: 3, damageDealt: 50 } }),
  ]);

  expect(summary.damageDealt).toBe(50);
  expect(summary.legendaryBonuses).toEqual([
    { bonus: "glare", count: 5 },
    { bonus: "curse", count: 1 },
  ]);
});
