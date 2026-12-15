import { afterEach, describe, expect, it, vi } from "vitest";
import {
  decodeEquipmentSet,
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
  encodeEquipmentSet,
} from "@lootlog/domain/equipment-set";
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
