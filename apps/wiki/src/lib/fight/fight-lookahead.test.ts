import { expect, test } from "vitest";
import { practiceDuel } from "./fight-practice";
import { fighter } from "./fight.fixtures";
import { fightOnce } from "./fight-simulator";
import { DEFAULT_AI_POLICY } from "./fight-tactics";
import type { ActiveSkill } from "./fight-skills";

const duel = (planAhead: boolean, hidden: boolean) => {
  const blow: ActiveSkill = {
    id: 1,
    name: "strike",
    resource: "energy",
    cost: 0,
    cooldown: 0,
    selfCast: false,
    melee: false,
    attacks: true,
    logged: [],
    effects: new Map([["adddmg_physical-perw", { value: 200, turns: 1 }]]),
  };

  const stun: ActiveSkill = {
    ...blow,
    id: 2,
    name: "stun",
    cooldown: 5,
    effects: new Map([["stun", { value: 100, turns: 1 }]]),
  };

  const estimate = fighter({
    hp: 3800,
    critChance: 0,
    physical: { min: 7000, max: 7000 },
  });

  const actor = fighter({
    hp: 10000,
    critChance: 0,
    tactics: {
      aiDepth: "deep",
      fallback: "ai",
      rules: [],
      actives: [blow, stun],
      policy: {
        ...DEFAULT_AI_POLICY,
        estimate,
        planAhead: planAhead ? "danger" : undefined,
      },
    },
  });

  const rival = hidden
    ? {
        ...estimate,
        mastery: { steps: ["attack" as const, blow], repeat: false },
      }
    : estimate;

  return { actor, rival };
};

test("the planner stuns to survive until a lethal strike without reading the rival's hidden skills", () => {
  const play = (planAhead: boolean, hidden: boolean) => {
    const { actor, rival } = duel(planAhead, hidden);
    const actions: string[] = [];

    const result = fightOnce(
      { teams: [[actor], [rival]], starter: 1 },
      8,
      (event) => {
        if (
          event.actor === 0 &&
          (event.kind === "skill" || event.kind === "strike")
        )
          actions.push(event.aiReason ?? "");
      },
      true,
    );

    return { winner: result.winner, first: actions[0] };
  };

  expect(play(false, false).winner).toBe(1);
  expect(play(true, false)).toEqual({ winner: 0, first: "lookahead" });
  expect(play(true, true)).toEqual({ winner: 0, first: "lookahead" });
});

test("a loss teaches a different legal action that saves the learner on a fresh roll", () => {
  const { actor, rival } = duel(false, false);
  const opponent = { ...rival, hp: 2800 };
  const policy = { ...DEFAULT_AI_POLICY, opener: 2 };

  const weak = {
    ...actor,
    hp: 6500,
    tactics: {
      ...actor.tactics,
      actives: actor.tactics.actives.map((skill) =>
        skill.id === 2 ? { ...skill, effects: new Map() } : skill,
      ),
      policy,
    },
  };

  const setup = { teams: [[weak], [opponent]], starter: 0 };
  const trained = practiceDuel(setup, 0, policy, policy, DEFAULT_AI_POLICY);

  const replay = (idle: number[]) => {
    const tactics = {
      ...weak.tactics,
      policy: { ...trained, idle: new Set(idle) },
    };

    return fightOnce(
      { ...setup, teams: [[{ ...weak, tactics }], [opponent]] },
      719,
    ).winner;
  };

  expect(fightOnce(setup, 719).winner).toBe(1);
  expect(replay([])).toBe(0);
  expect(replay([1])).toBe(1);
});
