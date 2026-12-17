import type { BattleWarrior } from "@/lib/api/battlelog-types";
import { createBattleWarrior } from "@/lib/testing/battle";
import { describe, expect, it } from "vitest";
import { getBattleDamageTags } from "./battle-damage-tag-data";

const summarize = (
  warrior: Partial<BattleWarrior>,
  opponent: Partial<BattleWarrior> = {},
) =>
  getBattleDamageTags(createBattleWarrior(warrior), [
    createBattleWarrior(opponent),
  ]).map(({ key, isSecondary }) => (isSecondary ? `${key}?` : key));

describe("getBattleDamageTags", () => {
  it.each([
    {
      build: "tracker with a fire bow and frost arrows",
      warrior: { prof: "t", fireDamage: 10_000, frostDamage: 1_400 },
      expected: ["fire", "frost?"],
    },
    {
      build: "mage with a lightning wand and a fire orb",
      warrior: { prof: "m", fireDamage: 5_000, lightningDamage: 10_000 },
      expected: ["lightning", "fire"],
    },
    {
      build: "blade dancer with poison and wound weapons",
      warrior: { prof: "b" },
      opponent: { poisonDamageTaken: 300, woundDamageTaken: 900 },
      expected: ["wound", "poison"],
    },
    {
      build:
        "two-handed warrior whose only wound came from a heavy-wound skill",
      warrior: { prof: "w" },
      opponent: { critWoundDamageTaken: 2_000 },
      expected: ["physical"],
    },
    {
      build: "hunter with a poison quiver",
      warrior: { prof: "h" },
      opponent: { poisonDamageTaken: 400 },
      expected: ["poison"],
    },
  ])("tags the $build", ({ warrior = {}, opponent, expected }) => {
    expect(summarize(warrior, opponent)).toEqual(expected);
  });
});
