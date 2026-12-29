import { describe, expect, it } from "vitest";
import type { CatalogItemDto } from "@lootlog/client/catalog";
import {
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
  upgradeSlot,
} from "@lootlog/domain/equipment-set";
import { wornItemsOf } from "@/hooks/use-worn-items";
import { countFights, fightScore, withSettledAi } from "@/lib/fight/fight-run";
import type { FightScorer } from "@/lib/fight/fight-scorer";
import { setFighterProfile } from "@/lib/fight/fighter-profile";
import {
  type SkillDefinition,
  skillPointsAt,
  spentSkillPoints,
} from "@/lib/skills/skill-tree";
import { SKILL_TREE as WARRIOR_SKILLS } from "@/lib/skills/trees/w";
import type {
  BuildItemFilters,
  BuildSlotId,
  SlotItemFilters,
} from "./build-pool";
import { type BuildSearchOptions, findBuild } from "./build-search";
import { buildSearchSeed, startingBuild } from "./build-search-inputs";
import { DEFAULT_BUILD_SETTINGS } from "./build-settings";

const LEVEL = 60;

const item = (
  id: number,
  type: string,
  stat: string,
  lvl = 50,
  professions = "w",
): CatalogItemDto => ({
  id,
  name: `item ${id}`,
  icon: "",
  stat: `${stat};lvl=${lvl};reqp=${professions}`,
  lvl,
  rarity: "unique",
  type,
  droppedBy: [],
  revisions: [],
  elasticLevel: false,
  event: false,
  retired: false,
});

const SWORD = item(1, "ONE_HAND_WEAPON", "dmg=1600,1920");

const STEADY_SWORD = item(13, "ONE_HAND_WEAPON", "dmg=3200,3800");

const SHARP_SWORD = item(2, "ONE_HAND_WEAPON", "dmg=7200,8000");

const SHIELD = item(3, "SHIELD", "ac=50");

const GREATSWORD = item(4, "TWO_HAND_WEAPON", "dmg=12000,13600");

const FUTURE_SWORD = item(5, "ONE_HAND_WEAPON", "dmg=40000,48000", 90);

const REFORGEABLE_SWORD = item(
  6,
  "ONE_HAND_WEAPON",
  "dmg=1600,1920;lvlupgs=20",
);

const EVENT_SWORD = {
  ...item(14, "ONE_HAND_WEAPON", "dmg=7200,8000"),
  event: true,
};

const HEROIC_SWORD = {
  ...item(16, "ONE_HAND_WEAPON", "dmg=3200,3800"),
  rarity: "HEROIC",
};

const TITAN_SWORD = {
  ...item(15, "ONE_HAND_WEAPON", "dmg=7200,8000"),
  droppedBy: [
    {
      key: "titan",
      id: 1,
      name: "titan",
      lvl: 60,
      icon: null,
      type: "TITAN",
      retired: false,
      dropRate: null,
    },
  ],
};

const SOCKETED_SWORD = item(
  8,
  "ONE_HAND_WEAPON",
  "dmg=7200,8000;socket_content=0",
);

const WEAK_SOCKETED_SWORD = item(
  40,
  "ONE_HAND_WEAPON",
  "dmg=100,120;socket_content=0",
);

const SYMBOLS = ["verycrit", "curse"].map((bonus, index) => ({
  id: 100 + index,
  stat: `legbon=${bonus},1;target_class=1;target_min_lvl=20;target_max_lvl=100`,
}));

const BLESSING = item(9, "BLESS", "hp=20");

const STRONG_BLESSING = item(10, "BLESS", "hp=90000");

const BOW = item(11, "DISTANCE_WEAPON", "dmg=90000,90000", 50, "h");

const QUIVER = item(12, "QUIVER", "hp=10", 50, "h");

const EQUAL_GREATSWORD = item(7, "TWO_HAND_WEAPON", "dmg=1600,1920");

const ITEMS = [
  SWORD,
  SHARP_SWORD,
  SHIELD,
  GREATSWORD,
  FUTURE_SWORD,
  REFORGEABLE_SWORD,
  EQUAL_GREATSWORD,
  SOCKETED_SWORD,
  WEAK_SOCKETED_SWORD,
  BLESSING,
  STRONG_BLESSING,
  BOW,
  QUIVER,
  STEADY_SWORD,
  EVENT_SWORD,
  HEROIC_SWORD,
  TITAN_SWORD,
];

const healthSkill = (
  id: number,
  weapon: "1h" | "2h",
  perRank: number,
): SkillDefinition => ({
  id,
  name: `skill ${id}`,
  description: "",
  level: 25,
  maxRank: 10,
  active: false,
  row: 0,
  column: id,
  element: "support",
  icon: [0, 0],
  weapons: [weapon],
  ranks: Array.from(
    { length: 10 },
    (_, rank) => `hp=${perRank * (rank + 1)}*lvl`,
  ),
});

const ONE_HANDED_HEALTH = healthSkill(1, "1h", 3);

const TWO_HANDED_HEALTH = healthSkill(2, "2h", 30);

const FIRST_WARRIOR_SKILLS = WARRIOR_SKILLS.filter(({ level }) => level === 25);

const itemsById = new Map(ITEMS.map((entry) => [entry.id, entry]));

const warrior = (items: EquipmentSet["items"]): EquipmentSet => ({
  ...EMPTY_EQUIPMENT_SET,
  profession: "w",
  level: LEVEL,
  items,
});

const NO_FILTERS: BuildItemFilters = {
  excludedItems: [],
  withoutEvents: false,
  withoutRetired: false,
  excludedSources: [],
  rarities: [],
  minLevel: null,
  maxLevel: null,
};

const WITHOUT_EVENTS: BuildItemFilters = { ...NO_FILTERS, withoutEvents: true };

type SearchOptions = BuildSearchOptions & {
  readonly itemFilters: SlotItemFilters;
  readonly onSubstitutes?: Parameters<typeof findBuild>[1]["onSubstitutes"];
};

const EQUIPMENT_ONLY: SearchOptions = {
  itemFilters: () => NO_FILTERS,
  equipment: true,
  skills: false,
  mastery: false,
  ai: false,
  lockedSlots: [],
  maxItemChanges: null,
  withoutBlessings: false,
  upgrade: 0,
  runs: 20,
};

type Pool = readonly (readonly [BuildSlotId, readonly CatalogItemDto[]])[];

const search = (
  set: EquipmentSet,
  pool: Pool,
  options: SearchOptions,
  {
    tree = [],
    signal = new AbortController().signal,
    against = set,
    starts = 1,
    score,
    onProgress = () => {},
  }: {
    tree?: readonly SkillDefinition[];
    signal?: AbortSignal;
    against?: EquipmentSet;
    starts?: number;
    score?: FightScorer;
    onProgress?: () => void;
  } = {},
) => {
  const opponent = setFighterProfile(
    against,
    wornItemsOf({ set: against, itemsById, symbols: undefined }),
    tree,
  );

  if (!opponent) throw new Error("The opponent needs a profession.");

  return findBuild(
    {
      set,
      opponent,
      names: { mine: "mine", opponent: "opponent" },
      levelAdvantage: true,
      starter: "mine",
      pool: new Map(pool),
      itemsById,
      symbols: SYMBOLS,
      tree,
    },
    {
      ...options,
      seed: 7,
      explainChanges: true,
      starts,
      settle: (fighters) => Promise.resolve(withSettledAi(fighters)),
      score:
        score ??
        ((fighters, runs, seed) =>
          Promise.resolve(
            signal.aborted
              ? null
              : fightScore([countFights(fighters, seed, 0, runs)], runs),
          )),
      onProgress,
    },
  );
};

describe("build search", () => {
  it("compares the original queue with learning AI only on the chosen side", async () => {
    const set = warrior({ weapon: SWORD.id });
    const modes = new Set<string>();

    const result = await search(
      set,
      [],
      { ...EQUIPMENT_ONLY, equipment: false, ai: true },
      {
        score: (fighters, runs, seed) => {
          const { mine, opponent } = fighters;

          modes.add(mine.tactics.aiDepth ?? "fast");
          expect(opponent.tactics.fallback).toBe("queue");

          return Promise.resolve(
            fightScore([countFights(fighters, seed, 0, runs)], runs),
          );
        },
      },
    );

    expect(modes).toEqual(new Set(["fast", "deep"]));
    expect(result?.set).toMatchObject({
      items: set.items,
      skills: set.skills,
      mastery: set.mastery,
      tactics: {
        mode: "ai",
        fallback: "ai",
        ai: { learns: true, depth: "deep" },
      },
    });
  });

  it("proposes the pool item that wins more fights against the opponent", async () => {
    const proposal = await search(
      warrior({ weapon: SWORD.id }),
      [["weapon", [SWORD, SHARP_SWORD]]],
      EQUIPMENT_ONLY,
    );

    expect(proposal?.set.items.weapon).toBe(SHARP_SWORD.id);
    expect(proposal?.improves).toBe(true);
    expect(proposal?.proposed.winRate).toBeGreaterThan(
      proposal?.current.winRate ?? 1,
    );
  });

  it("tells builds apart on a strengthened opponent once the worn one nearly always wins", async () => {
    const proposal = await search(
      warrior({ weapon: STEADY_SWORD.id }),
      [["weapon", [STEADY_SWORD, SHARP_SWORD]]],
      EQUIPMENT_ONLY,
      { against: warrior({ weapon: SWORD.id }) },
    );

    expect(proposal?.current.winRate).toBeGreaterThan(0.9);
    expect(proposal?.set.items.weapon).toBe(SHARP_SWORD.id);
    expect(proposal?.sparring?.boost).toBeGreaterThan(1);
    expect(proposal?.sparring?.proposed.winRate).toBeGreaterThan(
      proposal?.sparring?.current.winRate ?? 1,
    );
  });

  it("rejects a sparring gain when the chosen opponent wins more often after the swap", async () => {
    const substitutes: number[] = [];

    const proposal = await search(
      warrior({ weapon: STEADY_SWORD.id }),
      [["weapon", [STEADY_SWORD, SHARP_SWORD]]],
      {
        ...EQUIPMENT_ONLY,
        onSubstitutes: (swaps) => {
          for (const { set } of swaps)
            if (set.items.weapon) substitutes.push(set.items.weapon);
        },
      },
      {
        score: async ({ mine, opponentBoost }, runs) => {
          const swapped = mine.stats.physical.min > 5000;

          const baseline = (opponentBoost ?? 1) > 1 ? 0.3 : 0.95;
          const wins = Math.round(runs * (swapped ? 0.7 : baseline));

          const outcomes = new Float32Array(runs).fill(1, 0, wins);

          return fightScore([{ wins, margin: 0, outcomes }], runs);
        },
      },
    );

    expect(proposal?.sparring?.proposed.winRate).toBeGreaterThan(
      proposal?.sparring?.current.winRate ?? 1,
    );
    expect(proposal?.proposed.winRate).toBeLessThan(
      proposal?.current.winRate ?? 0,
    );
    expect(proposal?.improves).toBe(false);
    expect(substitutes).toContain(SHARP_SWORD.id);
    expect(substitutes).not.toContain(STEADY_SWORD.id);
  });

  it("picks the +5 bonus of an item it upgrades to the maximum", async () => {
    const proposal = await search(
      warrior({ weapon: SWORD.id }),
      [["weapon", [SHARP_SWORD]]],
      { ...EQUIPMENT_ONLY, upgrade: 5 },
    );

    expect(proposal?.set.items.weapon).toBe(SHARP_SWORD.id);
    expect(proposal?.set.upgrades.weapon?.bonus).toBeDefined();
  });

  it("replaces a worn +5 bonus that another bonus beats in fights", async () => {
    const proposal = await search(
      upgradeSlot(warrior({ weapon: SHARP_SWORD.id }), "weapon", {
        level: 5,
        bonus: "resdmg",
      }),
      [["weapon", [SHARP_SWORD]]],
      { ...EQUIPMENT_ONLY, upgrade: 5 },
    );

    expect(proposal?.set.upgrades.weapon?.bonus).toBeDefined();
    expect(proposal?.set.upgrades.weapon?.bonus).not.toBe("resdmg");
  });

  it.each(["bonuses", "symbols"] as const)(
    "changes only %s on worn gear without replacing it",
    async (axis) => {
      const set = upgradeSlot(
        warrior({ weapon: SOCKETED_SWORD.id }),
        "weapon",
        { level: 5 },
      );

      const proposal = await search(set, [], {
        ...EQUIPMENT_ONLY,
        equipment: false,
        [axis]: true,
      });

      expect(proposal?.set.items).toEqual(set.items);
      const upgrade = proposal?.set.upgrades.weapon;
      expect(upgrade?.level).toBe(5);
      expect(Boolean(upgrade?.bonus)).toBe(axis === "bonuses");
      expect(Boolean(upgrade?.symbol)).toBe(axis === "symbols");
    },
  );

  it("fills a missing +5 bonus and an empty socket that change no fight", async () => {
    const proposal = await search(
      upgradeSlot(warrior({ weapon: SOCKETED_SWORD.id }), "weapon", {
        level: 5,
      }),
      [["weapon", [SOCKETED_SWORD]]],
      { ...EQUIPMENT_ONLY, upgrade: 5 },
      {
        against: {
          ...warrior({ weapon: BOW.id, secondary: QUIVER.id }),
          profession: "h",
        },
      },
    );

    expect(proposal?.proposed.winRate).toBe(0);
    expect(proposal?.set.upgrades.weapon?.bonus).toBeDefined();
    expect(proposal?.set.upgrades.weapon?.symbol).toBeDefined();
  });

  it("reforges an item as far as the character's level allows", async () => {
    const proposal = await search(
      warrior({ weapon: SWORD.id }),
      [["weapon", [REFORGEABLE_SWORD]]],
      EQUIPMENT_ONLY,
    );

    expect(proposal?.set.items.weapon).toBe(REFORGEABLE_SWORD.id);
    expect(proposal?.set.upgrades.weapon?.reforge).toBe(LEVEL - 50);
  });

  it("drops the old symbol when switching to a weapon without a socket", async () => {
    const proposal = await search(
      upgradeSlot(warrior({ weapon: WEAK_SOCKETED_SWORD.id }), "weapon", {
        level: 5,
        symbol: "verycrit",
      }),
      [["weapon", [SHARP_SWORD]]],
      { ...EQUIPMENT_ONLY, upgrade: 5 },
    );

    expect(proposal?.set.items.weapon).toBe(SHARP_SWORD.id);
    expect(proposal?.set.upgrades.weapon?.symbol).toBeUndefined();
  });

  it("puts a symbol into the socket of an item it picks", async () => {
    const proposal = await search(
      warrior({ weapon: SWORD.id }),
      [["weapon", [SOCKETED_SWORD]]],
      EQUIPMENT_ONLY,
    );

    expect(proposal?.set.items.weapon).toBe(SOCKETED_SWORD.id);
    expect(proposal?.set.upgrades.weapon?.symbol).toBeDefined();
  });

  it("judges a weapon of another kind with the skills that fit it", async () => {
    const proposal = await search(
      {
        ...warrior({ weapon: SWORD.id }),
        skills: { [ONE_HANDED_HEALTH.id]: 10 },
      },
      [["weapon", [EQUAL_GREATSWORD]]],
      { ...EQUIPMENT_ONLY, skills: true },
      { tree: [ONE_HANDED_HEALTH, TWO_HANDED_HEALTH] },
    );

    expect(proposal?.set.items.weapon).toBe(EQUAL_GREATSWORD.id);
    expect(proposal?.set.skills).toEqual({ [TWO_HANDED_HEALTH.id]: 10 });
    expect(proposal?.set.tactics).toEqual(EMPTY_EQUIPMENT_SET.tactics);
  });

  it("keeps a locked slot even when the pool holds a stronger item", async () => {
    const proposal = await search(
      warrior({ weapon: SWORD.id }),
      [["weapon", [SHARP_SWORD]]],
      { ...EQUIPMENT_ONLY, lockedSlots: ["weapon"] },
    );

    expect(proposal?.set.items.weapon).toBe(SWORD.id);
    expect(proposal?.improves).toBe(false);
  });

  it("does not take a two-handed weapon that would drop a locked shield", async () => {
    const set = warrior({ weapon: SWORD.id, secondary: SHIELD.id });
    const pool: Pool = [["weapon", [GREATSWORD]]];

    const locked = await search(set, pool, {
      ...EQUIPMENT_ONLY,
      lockedSlots: ["secondary"],
    });

    const free = await search(set, pool, EQUIPMENT_ONLY);

    expect(locked?.set.items).toEqual(set.items);
    expect(free?.set.items).toEqual({ weapon: GREATSWORD.id });
  });

  it("takes off an item the character's profession cannot wear", async () => {
    const proposal = await search(
      { ...warrior({ weapon: SHARP_SWORD.id }), profession: "m" },
      [],
      EQUIPMENT_ONLY,
    );

    expect(proposal?.set.items.weapon).toBeUndefined();
    expect(proposal?.improves).toBe(true);
  });

  it("takes off a worn event item unless its slot is locked or allows event items, and compares with the set as worn", async () => {
    const set = warrior({ weapon: EVENT_SWORD.id });

    const free = await search(set, [], {
      ...EQUIPMENT_ONLY,
      itemFilters: () => WITHOUT_EVENTS,
    });

    const locked = await search(set, [], {
      ...EQUIPMENT_ONLY,
      itemFilters: () => WITHOUT_EVENTS,
      lockedSlots: ["weapon"],
    });

    const allowedInWeapon = await search(set, [], {
      ...EQUIPMENT_ONLY,
      itemFilters: (slotId) =>
        slotId === "weapon" ? NO_FILTERS : WITHOUT_EVENTS,
    });

    expect(free?.set.items.weapon).toBeUndefined();
    expect(free?.improves).toBe(true);
    expect(free?.proposed.winRate).toBeLessThan(free?.current.winRate ?? 0);
    expect(locked?.set.items.weapon).toBe(EVENT_SWORD.id);
    expect(allowedInWeapon?.set.items.weapon).toBe(EVENT_SWORD.id);
  });

  it("replaces a worn item of a rarity left out of the chosen rarities", async () => {
    const proposal = await search(
      warrior({ weapon: SHARP_SWORD.id }),
      [["weapon", [HEROIC_SWORD]]],
      {
        ...EQUIPMENT_ONLY,
        itemFilters: () => ({ ...NO_FILTERS, rarities: ["HEROIC"] }),
      },
    );

    expect(proposal?.set.items.weapon).toBe(HEROIC_SWORD.id);
    expect(proposal?.improves).toBe(true);
  });

  it("offers the best build without an item only a titan drops", async () => {
    const proposal = await search(
      warrior({ weapon: SWORD.id }),
      [["weapon", [SWORD, TITAN_SWORD]]],
      EQUIPMENT_ONLY,
    );

    const [alternative, ...others] = proposal?.alternatives ?? [];

    expect(proposal?.set.items.weapon).toBe(TITAN_SWORD.id);
    expect(alternative?.availability).toBe("withoutTitans");
    expect(alternative?.set.items.weapon).toBe(SWORD.id);
    expect(alternative?.winRate).toBe(proposal?.current.winRate);
    expect(alternative?.winRate).toBeLessThan(proposal?.proposed.winRate ?? 0);
    expect(others).toEqual([]);
  });

  it("keeps the strongest of many pool items that are screened on fewer fights", async () => {
    const weak = Array.from({ length: 31 }, (_, index) =>
      item(
        200 + index,
        "ONE_HAND_WEAPON",
        `dmg=${1600 + index},${1920 + index}`,
      ),
    );

    const proposal = await search(
      warrior({ weapon: SWORD.id }),
      [["weapon", [...weak, SHARP_SWORD]]],
      { ...EQUIPMENT_ONLY, runs: 200 },
    );

    expect(proposal?.set.items.weapon).toBe(SHARP_SWORD.id);
  });

  it("picks the blessing that wins more fights", async () => {
    const proposal = await search(
      warrior({ weapon: SWORD.id, blessing: BLESSING.id }),
      [["blessing", [STRONG_BLESSING]]],
      EQUIPMENT_ONLY,
    );

    expect(proposal?.set.items.blessing).toBe(STRONG_BLESSING.id);
    expect(proposal?.set.upgrades.blessing).toBeUndefined();
  });

  it("leaves the worn blessing alone when fights run without blessings", async () => {
    const proposal = await search(
      warrior({ weapon: SWORD.id, blessing: BLESSING.id }),
      [
        ["weapon", [SHARP_SWORD]],
        ["blessing", [STRONG_BLESSING]],
      ],
      { ...EQUIPMENT_ONLY, withoutBlessings: true },
    );

    expect(proposal?.set.items.weapon).toBe(SHARP_SWORD.id);
    expect(proposal?.set.items.blessing).toBe(BLESSING.id);
  });

  it("builds from level and profession alone even when a previous set exists", async () => {
    const original = {
      ...warrior({ weapon: GREATSWORD.id }),
      skills: { 2: 10 },
      mastery: { actions: [2], repeat: true },
    };

    const settings = { ...DEFAULT_BUILD_SETTINGS, startFromScratch: true };
    const empty = warrior({});

    const seedOf = (mine: EquipmentSet) =>
      buildSearchSeed({
        side: "mine",
        against: "references",
        settings,
        sets: { mine, opponent: empty },
      });

    expect(seedOf(original)).toBe(seedOf(empty));
    const start = startingBuild(original, settings);
    expect(start).toEqual(empty);

    const proposal = await search(
      start,
      [
        ["weapon", [STEADY_SWORD]],
        ["secondary", [SHIELD]],
      ],
      { ...EQUIPMENT_ONLY, skills: true, mastery: true },
      { tree: FIRST_WARRIOR_SKILLS, against: warrior({ weapon: SWORD.id }) },
    );

    expect(proposal?.set.items).toMatchObject({
      weapon: STEADY_SWORD.id,
      secondary: SHIELD.id,
    });
    expect(
      spentSkillPoints(FIRST_WARRIOR_SKILLS, proposal?.set.skills ?? {}),
    ).toBeGreaterThan(0);
    expect(proposal?.impacts?.[0]?.part).toBe("equipment");
    expect(proposal?.impacts?.at(-1)?.after).toBe(proposal?.proposed.winRate);
  });

  it("arms a bare hunter who dies before reaching an archer", async () => {
    const hunter = (items: EquipmentSet["items"]): EquipmentSet => ({
      ...warrior(items),
      profession: "h",
    });

    const proposal = await search(
      hunter({}),
      [
        ["weapon", [BOW]],
        ["secondary", [QUIVER]],
      ],
      EQUIPMENT_ONLY,
      { against: hunter({ weapon: BOW.id, secondary: QUIVER.id }) },
    );

    expect(proposal?.set.items).toEqual({
      weapon: BOW.id,
      secondary: QUIVER.id,
    });
    expect(proposal?.improves).toBe(true);
  });

  it("skips items above the character's level", async () => {
    const proposal = await search(
      warrior({ weapon: SWORD.id }),
      [["weapon", [FUTURE_SWORD]]],
      EQUIPMENT_ONLY,
    );

    expect(proposal?.set.items.weapon).toBe(SWORD.id);
  });

  it("spends skill points on a learnable plan that beats the unskilled mirror", async () => {
    const proposal = await search(
      warrior({ weapon: STEADY_SWORD.id, secondary: SHIELD.id }),
      [],
      { ...EQUIPMENT_ONLY, equipment: false, skills: true },
      { tree: WARRIOR_SKILLS },
    );

    const spent = spentSkillPoints(WARRIOR_SKILLS, proposal?.set.skills ?? {});

    expect(proposal?.improves).toBe(true);
    expect(proposal?.set.tactics).toEqual(EMPTY_EQUIPMENT_SET.tactics);
    expect(spent).toBeGreaterThan(0);
    expect(spent).toBeLessThanOrEqual(skillPointsAt(LEVEL));
  });

  it("moves a single point from a rank that adds nothing to a skill whose first rank pays off", async () => {
    const plateau = {
      ...healthSkill(3, "1h", 3),
      weapons: [],
      ranks: Array.from(
        { length: 10 },
        (_, rank) => `hp=${3 * Math.min(rank + 1, 9)}*lvl`,
      ),
    };

    const firstRank = {
      ...healthSkill(4, "1h", 0),
      weapons: [],
      ranks: Array.from({ length: 10 }, () => "hp=20*lvl"),
    };

    const proposal = await search(
      { ...warrior({}), level: 34, skills: { [plateau.id]: 10 } },
      [],
      { ...EQUIPMENT_ONLY, equipment: false, skills: true },
      { tree: [plateau, firstRank] },
    );

    expect(proposal?.set.skills).toEqual({
      [plateau.id]: 9,
      [firstRank.id]: 1,
    });
  });

  it("hands back a queue and rules the player can follow instead of the ai fallback", async () => {
    const proposal = await search(
      warrior({ weapon: STEADY_SWORD.id, secondary: SHIELD.id }),
      [],
      {
        ...EQUIPMENT_ONLY,
        equipment: false,
        skills: true,
        mastery: true,
        runs: 60,
      },
      { tree: WARRIOR_SKILLS },
    );

    expect(proposal?.set.tactics.fallback).toBe("queue");
    expect(proposal?.set.mastery.actions.length).toBeGreaterThan(0);
    expect(proposal?.impacts?.map(({ part }) => part)).toEqual([
      "skills",
      "strategy",
    ]);

    const control =
      proposal &&
      setFighterProfile(
        {
          ...proposal.set,
          mastery: EMPTY_EQUIPMENT_SET.mastery,
          tactics: EMPTY_EQUIPMENT_SET.tactics,
        },
        wornItemsOf({ set: proposal.set, itemsById, symbols: SYMBOLS }),
        WARRIOR_SKILLS,
      );

    const mirror = warrior({ weapon: STEADY_SWORD.id, secondary: SHIELD.id });

    const opponent = setFighterProfile(
      mirror,
      wornItemsOf({ set: mirror, itemsById, symbols: SYMBOLS }),
      WARRIOR_SKILLS,
    );

    if (!control || !opponent || !proposal) throw new Error("Missing proposal");

    const controlWins = countFights(
      {
        mine: control,
        opponent,
        names: { mine: "mine", opponent: "opponent" },
        levelAdvantage: true,
        starter: "mine",
      },
      8,
      0,
      proposal.runs,
    ).wins;

    expect(proposal.impacts?.[1]?.before).toBe(controlWins / proposal.runs);
    expect(proposal?.improves).toBe(true);
  });

  it("stops without a proposal once the search is aborted", async () => {
    const controller = new AbortController();

    controller.abort();

    const proposal = await search(
      warrior({ weapon: SWORD.id }),
      [["weapon", [SHARP_SWORD]]],
      { ...EQUIPMENT_ONLY, runs: 100_000 },
      { signal: controller.signal },
    );

    expect(proposal).toBeNull();
  });

  it("stops the other starts once one start cannot be scored", async () => {
    const { promise: released, resolve: release } = Promise.withResolvers();
    const pending: Promise<unknown>[] = [];
    let progressAfterReturn = 0;
    let returned = false;

    const proposal = await search(
      warrior({ weapon: SWORD.id }),
      [["weapon", [SWORD, SHARP_SWORD]]],
      EQUIPMENT_ONLY,
      {
        starts: 2,
        onProgress: () => {
          if (returned) progressAfterReturn += 1;
        },
        score: (fighters, runs, seed) => {
          if (pending.length === 0) {
            pending.push(Promise.resolve());

            return Promise.resolve(null);
          }

          const score = released.then(() =>
            fightScore([countFights(fighters, seed, 0, runs)], runs),
          );

          pending.push(score);

          return score;
        },
      },
    );

    returned = true;
    const callsAtReturn = pending.length;

    release(undefined);
    await Promise.all(pending);

    expect(proposal).toBeNull();
    expect(progressAfterReturn).toBe(0);
    expect(pending).toHaveLength(callsAtReturn);
  });
});
