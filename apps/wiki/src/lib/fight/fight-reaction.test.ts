import { SKILL_TREE as DANCER_SKILLS } from "@/lib/skills/trees/b";
import { expect, test } from "vitest";
import { SKILL_TREE as MAGE_SKILLS } from "@/lib/skills/trees/m";
import { activeSkill } from "./fighter-profile";
import type { ObservedOpponent } from "./fight-opponent-model";
import { practiceStyle } from "./fight-styles";
import { fighter } from "./fight.fixtures";
import { fightOnce } from "./fight-simulator";
import { DEFAULT_AI_POLICY } from "./fight-tactics";
import type { ActiveSkill } from "./fight-skills";

test("deep AI makes the same opening decision across live fight rolls", () => {
  const dart: ActiveSkill = {
    id: 7,
    name: "grot",
    resource: "energy",
    cost: 0,
    cooldown: 0,
    selfCast: false,
    melee: false,
    attacks: false,
    logged: [],
    effects: new Map([["dmg-target_absolute", { value: 1000, turns: 1 }]]),
  };

  const actor = fighter({
    physical: { min: 500, max: 1500 },
    tactics: { rules: [], fallback: "ai", aiDepth: "deep", actives: [dart] },
  });

  const rival = fighter({ physical: { min: 900, max: 1100 } });
  const choices = new Set<string>();
  const hits = new Set<number>();

  for (let seed = 0; seed < 32; seed += 1) {
    fightOnce({ teams: [[actor], [rival]] }, seed, (event, _, turn) => {
      if (turn === 0) choices.add(event.kind);

      if (turn === 1 && event.kind === "strike") hits.add(event.hp[0] ?? 0);
    });
  }

  expect(hits.size).toBeGreaterThan(1);
  expect(choices.size).toBe(1);
});

test("an unseen armor change alters the hit but not the decision made before it", () => {
  const magic: ActiveSkill = {
    id: 21,
    name: "spell",
    resource: "mana",
    cost: 0,
    cooldown: 0,
    selfCast: false,
    melee: false,
    attacks: false,
    logged: [],
    effects: new Map([["dmg-target_absolute", { value: 500, turns: 1 }]]),
  };

  const attack = (
    armor: number,
    masked: boolean,
    adaptive = false,
    absorb = 0,
  ) => {
    const estimate = masked ? fighter({ armor: 0, absorb }) : undefined;

    const actor = fighter({
      profession: "w",
      critChance: 0,
      tactics: {
        fallback: "ai",
        rules: [],
        aiDepth: adaptive ? "deep" : "fast",
        actives: [magic],
        policy: { ...DEFAULT_AI_POLICY, estimate },
      },
    });

    const rival = fighter({ armor, hp: 10000 });
    const first: string[] = [];

    fightOnce(
      { teams: [[actor], [rival]], starter: 0 },
      3,
      (event, _, turn) => {
        if (
          (turn === 0 || (adaptive && turn === 2)) &&
          (event.kind === "skill" || event.kind === "strike")
        )
          first.push(event.kind, String(event.hp[1]));
      },
    );

    return first;
  };

  expect(attack(0, true, true, 5000)[0]).toBe("skill");
  expect(attack(0, true)).toEqual(["strike", "9000"]);
  expect(attack(2000, true)[0]).toBe("strike");
  expect(attack(2000, true)[1]).not.toBe("9000");
  expect(attack(2000, false)[0]).toBe("skill");
  expect(attack(900, true, true).filter((_, index) => index % 2 === 0)).toEqual(
    ["strike", "skill"],
  );
  expect(attack(0, true, true).filter((_, index) => index % 2 === 0)).toEqual([
    "strike",
    "strike",
  ]);
});

test("estimates the same mana and wait from a fireball without reading the rival's learned rank", () => {
  const skill = MAGE_SKILLS.find((candidate) => candidate.id === 21);

  if (!skill) throw new Error("Missing fireball");

  const estimate = fighter({ mana: 100 });

  const actor = fighter({
    tactics: {
      fallback: "ai",
      rules: [],
      aiDepth: "deep",
      actives: [],
      policy: { ...DEFAULT_AI_POLICY, estimate },
    },
  });

  const observations = (rank: number) => {
    const rival = fighter({
      mana: 200,
      profession: "m",
      mastery: { steps: [activeSkill(skill, rank, 300)], repeat: false },
    });

    const samples: ObservedOpponent[] = [];

    fightOnce(
      { teams: [[actor], [rival]], starter: 1 },
      8,
      (event) => {
        if (event.kind === "strike" && event.actor === 0)
          samples.push(event.observation);
      },
      true,
    );

    return samples;
  };

  const low = observations(1);
  const high = observations(10);

  expect(low[0]).toMatchObject({
    mana: 45,
    casts: [{ id: 21, wait: 1, funded: false }],
  });
  expect(high[0]?.mana).toBe(low[0]?.mana);
  expect(high[0]?.casts).toEqual(low[0]?.casts);
  expect(high[1]?.casts).toMatchObject([{ id: 21, wait: 0 }]);
});

test("reserves the shield for an anticipated burst the rival can likely afford", () => {
  const shield: ActiveSkill = {
    id: 12,
    name: "shield",
    resource: "energy",
    cost: 0,
    cooldown: 8,
    selfCast: true,
    melee: false,
    attacks: false,
    logged: [],
    effects: new Map([["immunity_to_dmg", { value: 1, turns: 2 }]]),
  };

  const burst: ActiveSkill = {
    ...shield,
    id: 13,
    name: "burst",
    cooldown: 0,
    selfCast: false,
    attacks: true,
    effects: new Map([["adddmg_physical-perw", { value: 400, turns: 1 }]]),
  };

  const defend = (
    second: ActiveSkill,
    estimate = fighter({ energy: 100, mana: 100 }),
    aggressive: "adapt" | "ignore" | undefined = undefined,
  ) => {
    const actor = fighter({
      hp: 18500,
      critChance: 0,
      tactics: {
        fallback: "ai",
        rules: [],
        aiDepth: "deep",
        actives: [shield],
        policy: {
          ...DEFAULT_AI_POLICY,
          rescue: shield.id,
          estimate,
          adaptStyle: aggressive === "adapt",
        },
      },
    });

    const reference = fighter({
      critChance: 0,
      mana: 200,
      energy: 200,
      tactics: { fallback: "queue", rules: [], actives: [burst] },
      mastery: {
        steps: [
          { ...second, id: burst.id, name: burst.name },
          "attack",
          "attack",
          second,
          "attack",
          "attack",
          burst,
        ],
        repeat: false,
      },
    });

    const rival = aggressive
      ? practiceStyle(reference, "aggressive")
      : reference;

    const reactions: number[] = [];

    fightOnce(
      { teams: [[actor], [rival]], starter: 1 },
      8,
      (event, states) => {
        if (
          event.kind === "skill" &&
          event.actor === 0 &&
          event.aiReason === "anticipated"
        )
          reactions.push(states[1]?.moves ?? -1);
      },
      true,
    );

    return reactions;
  };

  expect(defend(burst)).toEqual([6]);
  expect(defend(burst, undefined, "ignore")).toEqual([]);
  expect(defend(burst, undefined, "adapt")).toEqual([2]);

  for (const resource of ["mana", "energy"] as const) {
    const expensive = {
      ...burst,
      resource,
      publicEstimate: { resource, cost: 40, cooldown: 2 },
    };

    expect(defend(expensive)).toEqual([]);
    expect(defend(expensive, fighter({ [resource]: 150 }))).toEqual([6]);
    expect(
      defend(
        { ...expensive, cost: 50, cooldown: 2 },
        fighter({ [resource]: 150 }),
      ),
    ).toEqual([6]);
  }

  expect(defend({ ...burst, id: 14, name: "other" })).toEqual([]);
});

test("abandons the armor priority once the log reports broken armor", () => {
  const shatter: ActiveSkill = {
    id: 21,
    name: "shatter",
    resource: "energy",
    cost: 0,
    cooldown: 0,
    selfCast: false,
    melee: false,
    attacks: true,
    logged: [],
    effects: new Map([["active_acdmg_per", { value: 50, turns: 1 }]]),
  };

  const quick: ActiveSkill = {
    ...shatter,
    id: 22,
    name: "quick",
    effects: new Map([["sa_per", { value: 40, turns: 1 }]]),
  };

  const actor = fighter({
    critChance: 0,
    tactics: {
      fallback: "ai",
      rules: [],
      aiDepth: "deep",
      actives: [shatter, quick],
      policy: { ...DEFAULT_AI_POLICY, weights: new Map([[shatter.id, 5]]) },
    },
  });

  const decisions: number[] = [];

  fightOnce(
    { teams: [[actor], [fighter({ armor: 500 })]], starter: 0 },
    42,
    (event) => {
      if (event.kind === "skill" && event.actor === 0)
        decisions.push(event.skill.id);
    },
  );

  expect(decisions.slice(0, 2)).toEqual([shatter.id, quick.id]);
});

test.each(["fast", "deep"] as const)(
  "%s AI does not waste its opener healing a full-health dancer against an armored paladin",
  (aiDepth) => {
    const actives = DANCER_SKILLS.filter(
      ({ id }) => id === 237 || id === 210,
    ).map((skill) => activeSkill(skill, 10, 271));

    const actor = fighter({
      level: 271,
      profession: "b",
      energy: 200,
      tactics: {
        fallback: "ai",
        aiDepth,
        rules: [],
        actives,
        policy: { ...DEFAULT_AI_POLICY, weights: new Map([[237, 5]]) },
      },
    });

    const rival = fighter({ level: 271, profession: "p", armor: 9000 });
    const opening: string[] = [];
    const bandages: number[] = [];

    fightOnce(
      { teams: [[actor], [rival]], starter: 0 },
      1471815145,
      (event, _, turn) => {
        if (turn === 0) opening.push(event.kind);

        if (
          event.kind === "skill" &&
          event.actor === 0 &&
          event.skill.id === 237
        )
          bandages.push(event.bandaged);
      },
    );

    expect(opening).toContain("strike");
    expect(bandages.length).toBeGreaterThan(0);
    expect(bandages.every((amount) => amount > 0)).toBe(true);
  },
);
