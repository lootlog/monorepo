import type { CatalogItemDto } from "@lootlog/client/catalog";
import { QueryClient } from "@tanstack/react-query";
import { configureApiClients } from "@lootlog/client/transport";
import { practiceRivals } from "./practice-rivals";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  decodeEquipmentSet,
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
  encodeEquipmentSet,
} from "@lootlog/domain/equipment-set";
import { SKILL_TREE as DANCER_SKILLS } from "@/lib/skills/trees/b";
import { SKILL_TREE as MAGE_SKILLS } from "@/lib/skills/trees/m";
import { SKILL_TREE as WARRIOR_SKILLS } from "@/lib/skills/trees/w";
import { optimizeMastery, TACTIC_FALLBACKS } from "./fight-optimizer";
import {
  countFights,
  type Fighters,
  learnsAi,
  runFight,
  tallyFightRange,
  withSettledAi,
} from "./fight-run";
import type { FightJob, FightJobResult } from "./fight-score.worker";
import { startFightScorer } from "./fight-scorer";
import { setFighterProfile } from "./fighter-profile";

const warrior = (level: number): EquipmentSet => ({
  ...EMPTY_EQUIPMENT_SET,
  profession: "w",
  level,
  skills: Object.fromEntries(
    WARRIOR_SKILLS.filter((skill) => skill.level <= level).map((skill) => [
      skill.id,
      3,
    ]),
  ),
});

const profileOf = (set: EquipmentSet) => {
  const profile = setFighterProfile(set, new Map(), WARRIOR_SKILLS);

  if (!profile) throw new Error("The fighter needs a profession.");

  return profile;
};

const MINE = warrior(60);

const FIGHTERS: Fighters = {
  mine: profileOf(MINE),
  opponent: profileOf(warrior(15)),
  names: { mine: "mine", opponent: "opponent" },
  levelAdvantage: true,
};

describe("mastery optimizer", () => {
  it("pairs a dancer's trained opener with conditional healing despite an unsafe queue and combo rule", async () => {
    const mine = setFighterProfile(
      {
        ...EMPTY_EQUIPMENT_SET,
        profession: "b",
        level: 271,
        skills: { 222: 10, 237: 10 },
        mastery: { actions: [237], repeat: true },
        tactics: {
          mode: "rules",
          fallback: "queue",
          rules: [{ action: 237, groups: [[{ kind: "combo", atLeast: 3 }]] }],
        },
      },
      new Map(),
      DANCER_SKILLS,
    );

    if (!mine) throw new Error("Missing dancer");

    const proposal = await optimizeMastery(
      { ...FIGHTERS, mine },
      {
        seed: 3,
        fallbacks: ["queue"],
        settle: (fighters) => Promise.resolve(fighters),
        score: ({ mine }) => {
          const opens = mine.tactics.rules.some(
            ({ step, groups }) =>
              step !== "attack" &&
              step !== "step" &&
              step.id === 222 &&
              groups.some((group) =>
                group.some((c) => c.kind === "ownTurn" && c.atMost === 1),
              ),
          );

          const heals = mine.tactics.rules.some(
            ({ step, groups }) =>
              step !== "attack" &&
              step !== "step" &&
              step.id === 237 &&
              groups.some((group) =>
                group.some(
                  (c) => c.kind === "ownHp" && c.below && c.percent === 65,
                ),
              ),
          );

          const winRate = Number(opens && heals);

          const score =
            winRate +
            mine.tactics.rules.filter(
              ({ step }) =>
                step !== "attack" && step !== "step" && step.id === 237,
            ).length *
              0.01;

          return Promise.resolve({
            winRate,
            margin: score,
            score,
            outcomes: Float32Array.of(score),
          });
        },
        onProgress: () => {},
      },
    );

    expect(proposal?.winRate).toBe(1);
    expect(proposal?.mastery.actions).not.toContain(237);

    const rules =
      proposal?.tactics.rules.filter(({ action }) => action === 237) ?? [];

    expect(rules.length).toBeGreaterThan(0);

    for (const rule of rules) {
      expect(rule.groups.length).toBeGreaterThan(0);

      for (const group of rule.groups) {
        expect(
          group.some((c) => c.kind === "ownHp" && c.below && c.percent <= 75),
        ).toBe(true);
      }
    }
  });

  it("can alternate a lasting weakening spell with an attack instead of repeating it every turn", async () => {
    const missile = 247;

    const mage = {
      ...EMPTY_EQUIPMENT_SET,
      profession: "m",
      level: 271,
      skills: { [missile]: 10 },
      mastery: { actions: [missile], repeat: true },
    } as const;

    const mine = setFighterProfile(mage, new Map(), MAGE_SKILLS);

    if (!mine) throw new Error("Missing mage");

    const proposal = await optimizeMastery(
      { ...FIGHTERS, mine },
      {
        seed: 3,
        fallbacks: ["queue"],
        settle: (fighters) => Promise.resolve(fighters),
        score: ({ mine }) => {
          const previous = mine.tactics.rules.find(
            ({ step }) => step === "attack",
          );

          const winRate = Number(
            previous?.groups.some((group) =>
              group.some(
                (c) =>
                  c.kind === "previous" &&
                  !c.enemy &&
                  c.skillId === missile &&
                  c.active,
              ),
            ),
          );

          return Promise.resolve({
            score: winRate,
            winRate,
            margin: winRate,
            outcomes: Float32Array.of(winRate),
          });
        },
        onProgress: () => {},
      },
    );

    expect(proposal?.winRate).toBe(1);
    expect(proposal?.tactics.rules).toContainEqual({
      action: missile,
      groups: [
        [{ kind: "previous", enemy: false, skillId: missile, active: false }],
      ],
    });
  });

  it("builds tactic rules that survive being saved with the set", async () => {
    const proposal = await optimizeMastery(FIGHTERS, {
      settle: (fighters) => Promise.resolve(withSettledAi(fighters)),
      seed: 3,
      fallbacks: TACTIC_FALLBACKS,
      score: ({ mine }) => {
        const score = mine.tactics.rules.length;

        return Promise.resolve({
          winRate: 0,
          margin: score,
          score,
          outcomes: Float32Array.of(score),
        });
      },
      onProgress: () => {},
    });

    const saved = decodeEquipmentSet(
      encodeEquipmentSet({
        ...MINE,
        mastery: proposal?.mastery ?? MINE.mastery,
        tactics: proposal?.tactics ?? MINE.tactics,
      }),
    );

    expect(proposal?.tactics.rules.length).toBeGreaterThan(0);
    expect(saved.tactics).toEqual(proposal?.tactics);
    expect(saved.mastery).toEqual(proposal?.mastery);
  });

  it.each([4, 6])(
    "conditions a rule only on a resource its skill spends (seed %i)",
    async (seed) => {
      const proposal = await optimizeMastery(FIGHTERS, {
        settle: (fighters) => Promise.resolve(withSettledAi(fighters)),
        seed,
        fallbacks: TACTIC_FALLBACKS,
        score: ({ mine }) => {
          const score = mine.tactics.rules.length;

          return Promise.resolve({
            winRate: 0,
            margin: score,
            score,
            outcomes: Float32Array.of(score),
          });
        },
        onProgress: () => {},
      });

      const resourceOf = new Map(
        FIGHTERS.mine.tactics.actives.map(({ id, resource }) => [id, resource]),
      );

      const mismatched = (proposal?.tactics.rules ?? []).filter(
        ({ action, groups }) =>
          groups
            .flat()
            .some(
              ({ kind }) =>
                (kind === "mana" || kind === "energy") &&
                (resourceOf.get(action) ?? kind) !== kind,
            ),
      );

      expect(proposal?.tactics.rules.length).toBeGreaterThan(0);
      expect(mismatched).toEqual([]);
    },
  );

  it("measures the health lead against health raised by a team aura", () => {
    const winner = profileOf(warrior(60));

    const { margin } = countFights(
      {
        ...FIGHTERS,
        mine: {
          ...winner,
          passives: { ...winner.passives, allyHealth: 50 },
        },
      },
      5,
      0,
      20,
    );

    expect(margin / 20).toBeLessThanOrEqual(1);
  });

  it("counts the same fights after the fighters cross to a worker", () => {
    expect(countFights(structuredClone(FIGHTERS), 5, 0, 50)).toEqual(
      countFights(FIGHTERS, 5, 0, 50),
    );
  });
});

const withAi = (fighters: Fighters): Fighters => ({
  ...fighters,
  mine: {
    ...fighters.mine,
    tactics: { ...fighters.mine.tactics, fallback: "ai" },
  },
});

describe("fight page run", () => {
  it("uses only the selected opponent information for training and keeps the original fighter for scoring", async () => {
    const restore = configureApiClients({
      catalog: { baseUrl: "https://catalog.test" },
    });

    const hits: CatalogItemDto[] = ["frost", "fire"].map((element, index) => ({
      id: 401 + index,
      type: "ONE_HAND_WEAPON",
      stat: `dmg=50,60;${element}=25,35`,
      lvl: 10,
      name: element,
      icon: "",
      rarity: "unique",
      droppedBy: [],
      revisions: [],
      elasticLevel: false,
      retired: false,
      event: false,
    }));

    vi.stubGlobal("fetch", () =>
      Promise.resolve(Response.json({ hits, estimatedTotalHits: hits.length })),
    );

    try {
      const prepare = practiceRivals(new QueryClient());
      const fighters = withAi(FIGHTERS);

      const opponent = {
        ...fighters.opponent,
        hands: { weapon: { type: "ONE_HAND_WEAPON", damage: ["fire"] } },
      };

      const practice = await prepare({ ...fighters, opponent });
      const trained = withSettledAi({ ...fighters, opponent }, practice);

      expect(trained.mine.tactics.policy?.estimate?.fire.max).toBeGreaterThan(
        0,
      );
      expect(trained.opponent).toBe(opponent);

      const unknown = await prepare({
        ...fighters,
        opponent,
        mine: {
          ...fighters.mine,
          tactics: { ...fighters.mine.tactics, knowledge: "unknown" },
        },
      });

      expect(unknown.mine?.stats.fire.max).toBe(0);

      const exact = await prepare({
        ...fighters,
        opponent,
        mine: {
          ...fighters.mine,
          tactics: { ...fighters.mine.tactics, knowledge: "exact" },
        },
      });

      expect(exact.mine).toBeUndefined();
    } finally {
      restore();
      vi.unstubAllGlobals();
    }
  });

  const run = (settle: (fighters: Fighters) => Promise<Fighters | null>) =>
    runFight(withAi(FIGHTERS), {
      runs: 20,
      signal: new AbortController().signal,
      settle,
      tally: (fighters, { from, to }) =>
        Promise.resolve(tallyFightRange(fighters, 5, from, to)),
      onProgress: () => {},
    });

  it("fights and replays with the rules its settler learned", async () => {
    const settled = withSettledAi(withAi(FIGHTERS));
    const fought = await run(() => Promise.resolve(settled));

    expect(fought && learnsAi(fought.fighters)).toBe(false);
    expect(fought?.summary.winRate[0]).toBe(
      countFights(settled, 5, 0, 20).wins / 20,
    );
  });

  it("plays no fight when learning was cancelled", async () => {
    expect(await run(() => Promise.resolve(null))).toBeNull();
  });
});

describe("fight scorer", () => {
  class SettlingWorker {
    static readonly started: SettlingWorker[] = [];

    private reply: (event: { data: FightJobResult }) => void = () => {};
    private job: FightJob | null = null;

    constructor() {
      SettlingWorker.started.push(this);
    }

    addEventListener(
      type: string,
      listener: (event: { data: FightJobResult }) => void,
    ) {
      if (type === "message") this.reply = listener;
    }

    postMessage(job: FightJob) {
      this.job = job;
    }

    terminate() {
      this.job = null;
    }

    finish() {
      if (this.job?.kind === "settle") {
        this.reply({
          data: {
            kind: "settle",
            id: this.job.id,
            fighters: this.job.fighters,
          },
        });
      }
    }
  }

  const start = () => {
    SettlingWorker.started.length = 0;
    vi.stubGlobal("Worker", SettlingWorker);

    const controller = new AbortController();
    const learning: boolean[] = [];

    const scorer = startFightScorer(controller.signal, (isLearning) =>
      learning.push(isLearning),
    );

    return { controller, learning, scorer };
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reports learning only while a fighter on the ai fallback settles", async () => {
    const { learning, scorer } = start();

    await scorer.settle(FIGHTERS);

    expect(learning).toEqual([]);

    const settling = scorer.settle(withAi(FIGHTERS));

    expect(learning).toEqual([true]);

    SettlingWorker.started[0]?.finish();
    await settling;

    expect(learning).toEqual([true, false]);
  });

  it("stops reporting learning the moment the run is cancelled", async () => {
    const { controller, learning, scorer } = start();
    const settling = scorer.settle(withAi(FIGHTERS));

    controller.abort();

    expect(learning).toEqual([true, false]);
    expect(await settling).toBeNull();
    expect(learning).toEqual([true, false]);
  });
});
