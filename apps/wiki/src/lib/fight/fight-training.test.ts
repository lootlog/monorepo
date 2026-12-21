import { NORMAL_ATTACK } from "@lootlog/domain/battle-mastery";
import { EMPTY_EQUIPMENT_SET } from "@lootlog/domain/equipment-set";
import { expect, test } from "vitest";
import { SKILL_TREE } from "@/lib/skills/trees/b";
import { setFighterProfile } from "./fighter-profile";
import { sampleFight } from "./fight-run";
import { trainTurn } from "./fight-training";

test("the opposing side can replay its own decision with its original energy and only learned moves", () => {
  const profile = setFighterProfile(
    {
      ...EMPTY_EQUIPMENT_SET,
      profession: "b",
      level: 271,
      skills: { 237: 10, 272: 10 },
      mastery: { actions: [237], repeat: false },
    },
    new Map(),
    SKILL_TREE,
  );

  if (!profile) throw new Error("Missing dancer");

  const opponent = {
    ...profile,
    stats: {
      ...profile.stats,
      energy: 100,
      hp: 500,
      physical: { min: 50000, max: 50000 },
      evadePoints: 0,
    },
  };

  const sample = sampleFight(
    {
      mine: { ...opponent, mastery: { steps: [], repeat: false } },
      opponent,
      names: { mine: "a", opponent: "b" },
      levelAdvantage: true,
      starter: "opponent",
    },
    33,
  );

  const opening = sample.turns.find((turn) => turn.number === 1)?.decision;

  if (!opening) throw new Error("Missing opening");

  const replay = structuredClone(opening);

  expect(trainTurn(replay, 209)).toBeNull();

  const result = trainTurn(replay, NORMAL_ATTACK);

  expect(result?.chosen).toMatchObject({ action: 237, healing: 0, cost: 58 });
  expect(result?.alternatives[0]).toMatchObject({
    action: NORMAL_ATTACK,
    verdict: "alternative",
  });
  expect(trainTurn(replay, 272)?.alternatives[0]?.action).toBe(272);
});
