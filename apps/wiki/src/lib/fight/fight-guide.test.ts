import { fighter } from "./fight.fixtures";
import { compareDecisions } from "./fight-comparison";
import { NORMAL_ATTACK } from "@lootlog/domain/battle-mastery";
import { expect, test } from "vitest";
import { EMPTY_EQUIPMENT_SET } from "@lootlog/domain/equipment-set";
import { SKILL_TREE } from "@/lib/skills/trees/b";
import { activeSkill, setFighterProfile } from "./fighter-profile";
import { fightGuide } from "./fight-guide";

test("the guide follows the legal opening and counts repeated low-health reactions once per fight", () => {
  const mine = setFighterProfile(
    {
      ...EMPTY_EQUIPMENT_SET,
      profession: "b",
      level: 271,
      skills: { 209: 10, 237: 10, 272: 10 },
      mastery: { actions: [222, 209], repeat: true },
      tactics: {
        mode: "rules",
        fallback: "queue",
        rules: [
          {
            action: 237,
            groups: [[{ kind: "ownHp", below: true, percent: 65 }]],
          },
          { action: 272, groups: [[{ kind: "ownTurn", atMost: 1 }]] },
        ],
      },
    },
    new Map(),
    SKILL_TREE,
  );

  if (!mine) throw new Error("Missing dancer");

  const fighters = {
    mine: { ...mine, stats: { ...mine.stats, energy: 500 } },
    opponent: {
      ...mine,
      stats: { ...mine.stats, physical: { min: 2200, max: 2200 } },
    },
    names: { mine: "a", opponent: "b" },
    levelAdvantage: true,
    starter: "mine",
  } as const;

  const guide = fightGuide(fighters, 42);

  expect(guide.opening.map((move) => move.action)).toEqual([
    272,
    NORMAL_ATTACK,
    NORMAL_ATTACK,
  ]);
  expect(guide.reactions).toEqual([
    expect.objectContaining({ action: 237, rule: 0, fights: guide.runs }),
  ]);

  const exhausted = fightGuide(
    { ...fighters, mine: { ...mine, stats: { ...mine.stats, energy: 60 } } },
    42,
  );

  expect(exhausted.shortage).toMatchObject({
    action: 237,
    resource: "energy",
    fights: exhausted.runs,
  });
  expect(guide.shortage).toBeUndefined();

  const [opening, rescue] = guide.comparisons ?? [];

  expect(opening?.alternatives.map((move) => move.action)).toEqual([
    NORMAL_ATTACK,
  ]);
  expect(rescue?.chosen.action).toBe(237);
  expect(rescue?.chosen.healing).toBeGreaterThan(0);
  expect(rescue?.alternatives[0]).toMatchObject({
    healing: 0,
    verdict: "uncertain",
  });
});

test("a lethal attack beats a forced full-health bandage even when the queue says to heal", () => {
  const skill = SKILL_TREE.find((entry) => entry.id === 237);

  if (!skill) throw new Error("Missing bandage");

  const mine = fighter({
    hp: 500,
    energy: 100,
    mastery: { steps: [activeSkill(skill, 10, 271)], repeat: false },
  });

  const enemy = fighter({ hp: 500 });

  const [decision] = compareDecisions(
    { teams: [[mine], [enemy]], starter: 0 },
    4,
    9,
  );

  expect(decision?.chosen).toMatchObject({
    action: 237,
    healing: 0,
    wins: 0,
    losses: decision?.runs,
  });
  expect(decision?.alternatives[0]).toMatchObject({
    action: NORMAL_ATTACK,
    damage: 500,
    gained: 0,
    lost: decision?.runs,
    wins: decision?.runs,
    verdict: "alternative",
  });
});
