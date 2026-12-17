import { groupBy, orderBy, pick, sum, uniq, uniqBy } from "es-toolkit";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import {
  type EquipmentSet,
  encodeEquipmentSet,
  equipItem,
  unequipSlot,
  upgradeSlot,
} from "@lootlog/domain/equipment-set";
import { itemForCharacter } from "@lootlog/domain/elastic-level";
import { handsFit } from "@lootlog/domain/equipment-slots";
import { socketOptions } from "@lootlog/domain/item-socket";
import { itemStatValue } from "@lootlog/domain/item-stat";
import {
  type ItemUpgrade,
  itemReforges,
  isUpgradable,
  MAX_UPGRADE_LEVEL,
  NO_UPGRADE,
  upgradeBonusOptions,
  type UpgradeLevel,
} from "@lootlog/domain/item-upgrade";
import { type SetItems, wornItemsOf } from "@/hooks/use-worn-items";
import type { TacticFallback } from "@lootlog/domain/battle-tactics";
import { optimizeMastery } from "@/lib/fight/fight-optimizer";
import { seededRandom } from "@/lib/fight/fight-random";
import { type BuildVerdict, sparringOf } from "./build-sparring";
import {
  type FightScore,
  type FightStarter,
  type Fighters,
  scoreLead,
} from "@/lib/fight/fight-run";
import type { FightScorer, FightSettler } from "@/lib/fight/fight-scorer";
import {
  type FighterProfile,
  setFighterProfile,
} from "@/lib/fight/fighter-profile";
import {
  type SkillDefinition,
  wornSkillWeapons,
} from "@/lib/skills/skill-tree";
import {
  BUILD_SLOTS,
  type BuildPool,
  type BuildSlotId,
  isSkippedItem,
  type SlotItemFilters,
} from "./build-pool";
import { filled, highest, playoff, type Scored, settle } from "./build-duel";
import { reviewBuild } from "./build-review";
import {
  searchCombinations,
  type SlotGene,
  slotGenes,
} from "./build-combinations";
import {
  type SkillMove,
  type SkillStride,
  skillMoves,
  withoutDeadSkills,
} from "./build-skill-moves";

export type BuildSearchPhase =
  | "equipment"
  | "skills"
  | "mastery"
  | "review"
  | "confirm"
  | "availability";

const RARE_SOURCES = {
  withoutTitans: ["TITAN"],
  withoutHeroes: ["TITAN", "HERO", "EVENT_HERO"],
  withoutColossi: ["COLOSSUS"],
} as const;

const isOnlyFrom = (item: CatalogItemDtoOutput, sources: readonly string[]) =>
  item.droppedBy.length > 0 &&
  item.droppedBy.every(({ type }) => type !== null && sources.includes(type));

const AVAILABILITY_TIERS = [
  {
    availability: "withoutTitans",
    isRare: (item: CatalogItemDtoOutput) =>
      isOnlyFrom(item, RARE_SOURCES.withoutTitans),
  },
  {
    availability: "withoutHeroes",
    isRare: (item: CatalogItemDtoOutput) =>
      isOnlyFrom(item, RARE_SOURCES.withoutHeroes),
  },
  {
    availability: "withoutColossi",
    isRare: (item: CatalogItemDtoOutput) =>
      isOnlyFrom(item, RARE_SOURCES.withoutColossi),
  },
  {
    availability: "withoutEvents",
    isRare: (item: CatalogItemDtoOutput) => item.event,
  },
] as const;

export type BuildAlternative = {
  readonly availability: (typeof AVAILABILITY_TIERS)[number]["availability"];
  readonly set: EquipmentSet;
  readonly winRate: number;
};

export type BuildSearchOptions = {
  readonly equipment: boolean;
  readonly skills: boolean;
  readonly mastery: boolean;
  readonly lockedSlots: readonly BuildSlotId[];
  readonly maxItemChanges: number | null;
  readonly withoutBlessings: boolean;
  readonly upgrade: UpgradeLevel;
  readonly runs: number;
};

export type BuildSearchInput = {
  readonly set: EquipmentSet;
  readonly opponent: FighterProfile;
  readonly names: Fighters["names"];
  readonly levelAdvantage: boolean;
  readonly starter: FightStarter;
  readonly pool: BuildPool;
  readonly itemsById: SetItems["itemsById"];
  readonly symbols: SetItems["symbols"];
  readonly tree: readonly SkillDefinition[];
};

export type BuildProposal = BuildVerdict & {
  readonly set: EquipmentSet;
  readonly alternatives: readonly BuildAlternative[];
  readonly runs: number;
  readonly facts: BuildSearchFacts;
};

type BuildSearchFacts = {
  readonly unwearableItems: number;
  readonly skippedItems: number;
  readonly catalogItems: number;
  readonly itemBuilds: number;
  readonly craftedBuilds: number;
  readonly skillBuilds: number;
  readonly tacticVariants: number;
  readonly rematches: number;
  readonly droppedChanges: number;
  readonly simulations: number;
};

type BuildSearchProgress = {
  readonly phase: BuildSearchPhase;
  readonly stage: number;
  readonly share: number;
  readonly variants: number;
  readonly simulations: number;
};

type BuildKind = "itemBuilds" | "craftedBuilds" | "skillBuilds";

const CONFIRM_RUNS = 2000;

export const BUILD_SEARCH_STARTS = 3;

const START_SEED_STEP = 0x9e3779b9;

const PICK_SEED = 3;

const SEARCH_ROUNDS = 2;

const SATURATED_WIN_RATE = 0.8;

const EXTRA_ROUNDS = 1;

const SKILL_ROUNDS = 4;

const SWAP_DROPS: Record<SkillStride, number> = { whole: 3, point: 1 };

const CRAFTED_CONTENDERS = 2;

const SLOT_GENES = 5;

const NEUTRAL_LEAD = -0.5;

const SCREEN_SHARE = 0.25;

const MIN_SCREEN_RUNS = 50;

const MIN_SCREENED_SETS = 8;

const SURVIVOR_SHARE = 0.25;

const MIN_SURVIVORS = 3;

class SearchAborted extends Error {}

const withFallback = (
  set: EquipmentSet,
  fallback: TacticFallback,
): EquipmentSet => ({
  ...set,
  tactics: {
    ...set.tactics,
    mode: set.tactics.mode === "rules" ? "rules" : fallback,
    fallback,
  },
});

const searchStarts = (
  options: Pick<BuildSearchOptions, "equipment" | "skills">,
  starts: number,
) => (options.equipment || options.skills ? starts : 1);

export const buildSearchStages = (
  options: Pick<BuildSearchOptions, "equipment" | "skills" | "mastery">,
  starts: number,
): BuildSearchPhase[] => [
  ...Array.from(
    {
      length: searchStarts(options, starts) * (SEARCH_ROUNDS + EXTRA_ROUNDS),
    },
    () => [
      ...(options.equipment ? (["equipment"] as const) : []),
      ...(options.skills ? (["skills"] as const) : []),
    ],
  ).flat(),
  ...(options.mastery ? (["mastery"] as const) : []),
  "review",
  "confirm",
  ...(options.equipment ? (["availability"] as const) : []),
];

export const findBuild = async (
  input: BuildSearchInput,
  options: BuildSearchOptions & {
    readonly itemFilters: SlotItemFilters;
    readonly seed: number;
    readonly starts: number;
    readonly score: FightScorer;
    readonly settle: FightSettler;
    readonly onProgress: (progress: BuildSearchProgress) => void;
  },
): Promise<BuildProposal | null> => {
  const { tree, pool } = input;
  const { seed } = options;

  const locked = new Set<BuildSlotId>([
    ...options.lockedSlots,
    ...(options.withoutBlessings ? (["blessing"] as const) : []),
  ]);

  const itemsById = new Map([
    ...input.itemsById,
    ...[...pool.values()].flat().map((item) => [item.id, item] as const),
  ]);

  const typeOf = (itemId: number | undefined) =>
    itemId === undefined ? undefined : itemsById.get(itemId)?.type;

  const wornOf = (set: EquipmentSet) =>
    wornItemsOf({ set, itemsById, symbols: input.symbols });

  const skillContext = { tree, wornOf };

  const plainFightersOf = (set: EquipmentSet): Fighters | null => {
    const mine = setFighterProfile(set, wornOf(set), tree);

    return mine
      ? {
          mine,
          opponent: input.opponent,
          names: input.names,
          levelAdvantage: input.levelAdvantage,
          starter: input.starter,
        }
      : null;
  };

  const stages = buildSearchStages(options, options.starts);

  const starts = searchStarts(options, options.starts);

  const startStages =
    stages.filter((phase) => phase === "equipment" || phase === "skills")
      .length / starts;

  const facts = {
    unwearableItems: 0,
    skippedItems: 0,
    catalogItems: new Set([...pool.values()].flat().map((item) => item.id))
      .size,
    itemBuilds: 0,
    craftedBuilds: 0,
    skillBuilds: 0,
    tacticVariants: 0,
    rematches: 0,
    droppedChanges: 0,
    simulations: 0,
  };

  let stage = 0;
  let shown = { phase: stages[0] ?? "confirm", stage, share: 0 };
  let stopped = false;

  const emit = () => {
    if (stopped) return;

    options.onProgress({
      ...shown,
      variants:
        facts.itemBuilds +
        facts.craftedBuilds +
        facts.skillBuilds +
        facts.tacticVariants,
      simulations: facts.simulations,
    });
  };

  const report = (phase: BuildSearchPhase, share: number) => {
    stage = Math.max(stage, stages.indexOf(phase, stage));
    shown = {
      phase,
      stage,
      share: (stage + Math.min(1, share)) / stages.length,
    };
    emit();
  };

  const finish = (phase: BuildSearchPhase) => {
    report(phase, 1);
    stage += 1;
  };

  const simulateWith = async (
    set: EquipmentSet,
    runs: number,
    runSeed: number,
    against: (set: EquipmentSet) => Fighters | null,
  ) => {
    const fighters = stopped ? null : against(set);

    const score = fighters
      ? await options.score(fighters, runs, runSeed)
      : null;

    if (!score || stopped) throw new SearchAborted();

    facts.simulations += runs;
    emit();

    return score;
  };

  const counted = new Set<string>();

  const screenRuns = Math.max(
    MIN_SCREEN_RUNS,
    Math.ceil(options.runs * SCREEN_SHARE),
  );

  const equipped = (
    set: EquipmentSet,
    slotId: BuildSlotId,
    item: CatalogItemDtoOutput,
    upgrade: ItemUpgrade,
  ) => {
    const reforges = itemReforges(itemForCharacter(item, set.level));

    for (let reforge = reforges; reforge >= 0; reforge -= 1) {
      const next = equipItem(set, item, { ...upgrade, reforge }, typeOf);

      if (wornOf(next).get(slotId)?.issues.length === 0) return next;
    }

    return null;
  };

  const withItem = (
    set: EquipmentSet,
    slotId: BuildSlotId,
    item: CatalogItemDtoOutput,
  ) => {
    if (
      slotId === "secondary" &&
      !handsFit(typeOf(set.items.weapon), item.type)
    ) {
      return null;
    }

    const next = equipped(set, slotId, item, {
      level: isUpgradable(itemForCharacter(item, set.level))
        ? options.upgrade
        : 0,
      bonus: set.upgrades[slotId]?.bonus,
      symbol: set.upgrades[slotId]?.symbol,
    });

    if (!next || slotId !== "weapon" || next.items.secondary !== undefined) {
      return next;
    }

    if (locked.has("secondary")) {
      return set.items.secondary === undefined ? next : null;
    }

    const secondary = pool
      .get("secondary")
      ?.find((candidate) => handsFit(item.type, candidate.type));

    return (
      (secondary &&
        equipped(next, "secondary", secondary, {
          level: isUpgradable(itemForCharacter(secondary, set.level))
            ? options.upgrade
            : 0,
        })) ??
      next
    );
  };

  const reforgedChoices = (set: EquipmentSet, slotId: BuildSlotId) => {
    const item = itemsById.get(set.items[slotId] ?? Number.NaN);

    const reforged =
      item && equipped(set, slotId, item, set.upgrades[slotId] ?? NO_UPGRADE);

    return reforged ? [reforged] : [];
  };

  const bonusChoices = (set: EquipmentSet, slotId: BuildSlotId) => {
    const item = itemsById.get(set.items[slotId] ?? Number.NaN);
    const upgrade = set.upgrades[slotId];

    return item && upgrade?.level === MAX_UPGRADE_LEVEL
      ? upgradeBonusOptions(itemForCharacter(item, set.level)).map(({ key }) =>
          upgradeSlot(set, slotId, { ...upgrade, bonus: key }),
        )
      : [];
  };

  const symbolChoices = (set: EquipmentSet, slotId: BuildSlotId) => {
    const item = itemsById.get(set.items[slotId] ?? Number.NaN);

    return item
      ? socketOptions(
          itemForCharacter(item, set.level),
          input.symbols ?? [],
        ).map(({ bonus }) =>
          upgradeSlot(set, slotId, {
            ...(set.upgrades[slotId] ?? NO_UPGRADE),
            symbol: bonus,
          }),
        )
      : [];
  };

  const skillWeaponsOf = (set: EquipmentSet) =>
    [...wornSkillWeapons(wornOf(set))].sort().join();

  const rivalsOf = (base: EquipmentSet, tried: readonly Scored[]) => {
    const skillWeapons = skillWeaponsOf(base);

    const others = tried.filter(
      ({ set }) => skillWeaponsOf(set) !== skillWeapons,
    );

    return options.skills
      ? Object.values(
          groupBy(others, ({ set }) => skillWeaponsOf(set)),
        ).flatMap(([first, ...rest]) => (first ? [highest(first, rest)] : []))
      : [];
  };

  const legendaryOf = (itemId: number | undefined) => {
    const item = itemsById.get(itemId ?? Number.NaN);
    const bonus = item && itemStatValue(item.stat, "legbon");

    return bonus?.split(",")[0];
  };

  const isWearable = (set: EquipmentSet) =>
    [...wornOf(set).values()].every(({ issues }) => issues.length === 0);

  const genesOf = (
    variants: ReadonlyMap<BuildSlotId, readonly Scored[]>,
    isAllowed: (set: EquipmentSet, slotId: BuildSlotId) => boolean,
  ) =>
    new Map(
      [...variants].map(([slotId, scoredVariants]) => [
        slotId,
        slotGenes(
          slotId,
          scoredVariants.filter(({ set }) => isAllowed(set, slotId)),
          SLOT_GENES,
          legendaryOf,
        ),
      ]),
    );

  const wearGene = (set: EquipmentSet, slotId: BuildSlotId, gene: SlotGene) => {
    const item = itemsById.get(gene.itemId);

    return item
      ? equipped(set, slotId, item, gene.upgrade ?? NO_UPGRADE)
      : null;
  };

  const anyItem = () => true;

  const keepWhere = (
    set: EquipmentSet,
    keeps: (slotId: BuildSlotId, kept: EquipmentSet) => boolean,
  ) =>
    options.equipment
      ? BUILD_SLOTS.reduce(
          (kept, slotId) =>
            locked.has(slotId) || keeps(slotId, kept)
              ? kept
              : unequipSlot(kept, slotId),
          set,
        )
      : set;

  const wearable = (set: EquipmentSet) =>
    keepWhere(set, (slotId, kept) => !wornOf(kept).get(slotId)?.issues.length);

  const withoutSkipped = (set: EquipmentSet) =>
    keepWhere(set, (slotId) => {
      const item = itemsById.get(set.items[slotId] ?? Number.NaN);

      return (
        item === undefined || !isSkippedItem(item, options.itemFilters(slotId))
      );
    });

  const itemCount = (set: EquipmentSet) => Object.keys(set.items).length;

  type StartProgress = {
    readonly report: (phase: BuildSearchPhase, share: number) => void;
    readonly finish: (phase: BuildSearchPhase) => void;
  };

  const searcherOf = (searchSeed: number, progress: StartProgress) => {
    const sparring = sparringOf(plainFightersOf);

    const fightersOf = (set: EquipmentSet) => sparring.fightersOf(set);

    const scores = new Map<string, Promise<FightScore>>();

    const scoreOf = (
      set: EquipmentSet,
      kind: BuildKind,
      runs: number = options.runs,
    ) => {
      const build = encodeEquipmentSet(set);
      const key = `${runs}|${build}`;
      const known = scores.get(key);

      if (known) return known;

      const score = simulateWith(set, runs, searchSeed, fightersOf);

      if (!counted.has(build)) facts[kind] += 1;

      counted.add(build);
      scores.set(key, score);

      return score;
    };

    const screened = async (
      sets: readonly EquipmentSet[],
      kind: BuildKind,
      onScored: () => void,
      groupOf: (set: EquipmentSet) => string,
    ) => {
      if (
        kind === "craftedBuilds" ||
        sets.length < MIN_SCREENED_SETS ||
        screenRuns * 2 > options.runs
      ) {
        return sets;
      }

      const glimpsed = await Promise.all(
        sets.map(async (set) => {
          const score = await scoreOf(set, kind, screenRuns);

          onScored();

          return { set, score };
        }),
      );

      const ranked = orderBy(glimpsed, [({ score }) => score.score], ["desc"]);

      return uniq([
        ...ranked.slice(
          0,
          Math.max(MIN_SURVIVORS, Math.ceil(sets.length * SURVIVOR_SHARE)),
        ),
        ...uniqBy(ranked, ({ set }) => groupOf(set)),
      ]).map(({ set }) => set);
    };

    const scored = async (
      sets: readonly EquipmentSet[],
      kind: BuildKind,
      onScored: () => void = () => {},
      groupOf: (set: EquipmentSet) => string = () => "",
    ): Promise<Scored[]> => {
      const survivors = await screened(sets, kind, onScored, groupOf);

      return Promise.all(
        survivors.map(async (set) => {
          const score = await scoreOf(set, kind);

          if (survivors === sets) onScored();

          return { set, score };
        }),
      );
    };

    const rematchOf =
      (kind: BuildKind) => (set: EquipmentSet, runs: number) => {
        facts.rematches += 0.5;

        return scoreOf(set, kind, runs);
      };

    const duel = (holder: Scored, challenger: Scored, kind: BuildKind) =>
      settle(holder, challenger, options.runs, rematchOf(kind));

    const decide = (
      holder: Scored,
      rivals: readonly Scored[],
      kind: BuildKind,
    ) => {
      const [first, ...rest] = rivals;

      return first ? duel(holder, highest(first, rest), kind) : holder;
    };

    const bestOf = async (
      start: Scored,
      sets: readonly EquipmentSet[],
      kind: BuildKind,
      isStartIncomplete = false,
    ) => {
      const rivals = await scored(sets, kind);

      return isStartIncomplete
        ? filled(start, rivals, options.runs, rematchOf(kind))
        : decide(start, rivals, kind);
    };

    const fairestOf = async (
      start: Scored,
      sets: readonly EquipmentSet[],
      kind: BuildKind,
    ) => {
      const [first, ...rest] = await scored(sets, kind);

      return first
        ? playoff(first, rest, options.runs, rematchOf(kind))
        : start;
    };

    const craft = async (start: Scored, slotId: BuildSlotId) => {
      const reforged = await bestOf(
        start,
        reforgedChoices(start.set, slotId),
        "craftedBuilds",
      );

      const upgraded = await fairestOf(
        reforged,
        bonusChoices(reforged.set, slotId),
        "craftedBuilds",
      );

      return bestOf(
        upgraded,
        symbolChoices(upgraded.set, slotId),
        "craftedBuilds",
        upgraded.set.upgrades[slotId]?.symbol === undefined,
      );
    };

    let combinationRounds = 0;

    let lastVariants: ReadonlyMap<BuildSlotId, readonly Scored[]> = new Map();

    const combined = async (
      start: Scored,
      genes: ReadonlyMap<BuildSlotId, readonly SlotGene[]>,
    ) => {
      combinationRounds += 1;

      const found = await searchCombinations({
        start,
        genes,
        wear: wearGene,
        isWearable,
        score: (sets) => scored(sets, "itemBuilds"),
        legendaryOf,
        random: seededRandom(searchSeed + combinationRounds),
      });

      return decide(start, found, "itemBuilds");
    };

    const searchEquipment = async (start: Scored) => {
      const slots = BUILD_SLOTS.filter(
        (slotId) => !locked.has(slotId) && (pool.get(slotId)?.length ?? 0) > 0,
      );

      const variants = new Map<BuildSlotId, readonly Scored[]>();

      let best = start;

      for (const [slotIndex, slotId] of slots.entries()) {
        const base = best.set;

        const sets = (pool.get(slotId) ?? []).flatMap(
          (item) => withItem(base, slotId, item) ?? [],
        );

        let done = 0;

        const tried = await scored(
          sets,
          "itemBuilds",
          () => {
            done += 1;
            progress.report(
              "equipment",
              (slotIndex + done / sets.length) / slots.length,
            );
          },
          options.skills ? skillWeaponsOf : undefined,
        );

        const respecced = await Promise.all(
          rivalsOf(base, tried).map((rival) => improveSkills(rival, () => {})),
        );

        const [first, ...rest] = tried;

        const worn =
          base.items[slotId] === undefined && first
            ? await playoff(first, rest, options.runs, rematchOf("itemBuilds"))
            : await decide(best, tried, "itemBuilds");

        best = await decide(worn, respecced, "skillBuilds");

        const contenders = [
          best,
          ...orderBy(tried, [({ score }) => score.score], ["desc"]).slice(
            0,
            CRAFTED_CONTENDERS,
          ),
        ];

        const [crafted, ...others] = await Promise.all(
          contenders.map((contender) => craft(contender, slotId)),
        );

        best = crafted ? await decide(crafted, others, "craftedBuilds") : best;

        variants.set(slotId, [
          best,
          ...tried,
          ...(crafted ? [crafted] : []),
          ...others,
        ]);

        progress.report("equipment", (slotIndex + 1) / slots.length);
      }

      lastVariants = variants;
      best = await combined(best, genesOf(variants, anyItem));

      progress.finish("equipment");

      return best;
    };

    const scoredMoves = async (moves: readonly SkillMove[]) => {
      const scores = await scored(
        moves.map(({ set }) => set),
        "skillBuilds",
      );

      return orderBy(
        scores.flatMap(({ set, score }) => {
          const move = moves.find((candidate) => candidate.set === set);

          return move ? [{ ...move, score }] : [];
        }),
        [(move) => move.score.score],
        ["desc"],
      );
    };

    const spendPoints = async (start: Scored) => {
      let best = start;
      let spent = true;

      while (spent) {
        spent = false;

        const raises = await scoredMoves(
          skillMoves(skillContext, best.set, "raise"),
        );

        for (const raise of raises) {
          if (scoreLead(raise.score, best.score) < NEUTRAL_LEAD) break;

          const set = skillMoves(skillContext, best.set, "raise").find(
            (move) => move.skillId === raise.skillId,
          )?.set;

          const score = set ? await scoreOf(set, "skillBuilds") : null;

          if (set && score && scoreLead(score, best.score) >= NEUTRAL_LEAD) {
            best = { set, score };
            spent = true;
          }
        }
      }

      return best;
    };

    const swapSkills = async (start: Scored, stride: SkillStride) => {
      const drops = await scoredMoves(
        skillMoves(skillContext, start.set, "drop", stride),
      );

      const sets = drops
        .slice(0, SWAP_DROPS[stride])
        .flatMap((drop) =>
          skillMoves(skillContext, drop.set, "raise", stride).flatMap((move) =>
            move.skillId === drop.skillId ? [] : [move.set],
          ),
        );

      return bestOf(start, sets, "skillBuilds");
    };

    const improveSkills = async (
      start: Scored,
      onRound: (share: number) => void,
    ) => {
      const set = withoutDeadSkills(skillContext, start.set);

      let best =
        set === start.set
          ? start
          : { set, score: await scoreOf(set, "skillBuilds") };

      for (let round = 0; round < SKILL_ROUNDS; round += 1) {
        const before = best.score.score;

        best = await spendPoints(best);
        onRound((round + 1 / 3) / SKILL_ROUNDS);
        best = await swapSkills(best, "whole");
        onRound((round + 2 / 3) / SKILL_ROUNDS);
        best = await swapSkills(best, "point");
        onRound((round + 1) / SKILL_ROUNDS);

        if (best.score.score <= before) break;
      }

      return best;
    };

    const searchSkills = async (start: Scored) => {
      const best = await improveSkills(start, (share) =>
        progress.report("skills", share),
      );

      progress.finish("skills");

      return best;
    };

    const settled = async (set: EquipmentSet): Promise<Scored> => {
      if (stopped || !(await sparring.settle(set, options.settle)))
        throw new SearchAborted();

      scores.clear();

      const score = await scoreOf(set, "itemBuilds");

      return score.winRate > SATURATED_WIN_RATE && sparring.toughen()
        ? settled(set)
        : { set, score };
    };

    return {
      sparring,
      fightersOf,
      scored,
      combined,
      settled,
      searchEquipment,
      searchSkills,
      variants: () => lastVariants,
    };
  };

  type Searcher = ReturnType<typeof searcherOf>;

  const tuneMastery = async (
    found: EquipmentSet,
    against: (set: EquipmentSet) => Fighters | null,
  ) => {
    const set = withFallback(found, "queue");
    const fighters = against(set);

    const proposal = fighters
      ? await optimizeMastery(fighters, {
          seed,
          fallbacks: ["queue"],
          score: options.score,
          settle: options.settle,
          onProgress: (share) => report("mastery", share),
        })
      : null;

    if (!proposal) throw new SearchAborted();

    facts.simulations += proposal.simulations;
    facts.tacticVariants += proposal.variants;
    finish("mastery");

    return proposal.isBetter
      ? { ...set, mastery: proposal.mastery, tactics: proposal.tactics }
      : set;
  };

  const alternativeTo = async (
    searcher: Searcher,
    found: EquipmentSet,
    isRare: (item: CatalogItemDtoOutput) => boolean,
  ) => {
    const isAllowed = (set: EquipmentSet, slotId: BuildSlotId) => {
      const item = itemsById.get(set.items[slotId] ?? Number.NaN);

      return item === undefined || !isRare(item);
    };

    const rareSlots = BUILD_SLOTS.filter(
      (slotId) => !locked.has(slotId) && !isAllowed(found, slotId),
    );

    if (rareSlots.length === 0) return null;

    const genes = genesOf(searcher.variants(), isAllowed);

    const replaced = rareSlots.reduce((set, slotId) => {
      const [gene] = genes.get(slotId) ?? [];

      return (gene && wearGene(set, slotId, gene)) ?? unequipSlot(set, slotId);
    }, found);

    const [start] = await searcher.scored([replaced], "itemBuilds");

    return start ? (await searcher.combined(start, genes)).set : null;
  };

  const alternativesTo = async (searcher: Searcher, found: EquipmentSet) => {
    const alternatives: BuildAlternative[] = [];
    const known = new Set([encodeEquipmentSet(found)]);

    for (const [
      index,
      { availability, isRare },
    ] of AVAILABILITY_TIERS.entries()) {
      const set = await alternativeTo(searcher, found, isRare);
      const key = set && encodeEquipmentSet(set);

      if (set && key && !known.has(key)) {
        known.add(key);

        const { winRate } = await simulateWith(
          set,
          CONFIRM_RUNS,
          seed + 1,
          plainFightersOf,
        );

        alternatives.push({ availability, set, winRate });
      }

      report("availability", (index + 1) / AVAILABILITY_TIERS.length);
    }

    return alternatives;
  };

  const search = async () => {
    const bare = options.withoutBlessings
      ? unequipSlot(input.set, "blessing")
      : input.set;

    const wearing = wearable(bare);
    const worn = withoutSkipped(wearing);

    facts.unwearableItems = itemCount(bare) - itemCount(wearing);
    facts.skippedItems = itemCount(wearing) - itemCount(worn);

    const start: EquipmentSet = options.skills
      ? withFallback(worn, "ai")
      : worn;

    const positions = Array.from({ length: starts }, () => 0);
    const searching = Array.from({ length: starts }, () => 0);

    const startProgress = (startIndex: number): StartProgress => {
      let local = 0;

      const report = (phase: BuildSearchPhase, share: number) => {
        local = Math.max(local, stages.indexOf(phase, local));
        searching[startIndex] = local;
        positions[startIndex] = local + Math.min(1, share);
        stage = Math.max(stage, Math.min(...searching));
        shown = {
          phase: stages[stage] ?? phase,
          stage,
          share: sum(positions) / stages.length,
        };
        emit();
      };

      return {
        report,
        finish: (phase) => {
          report(phase, 1);
          local += 1;
          searching[startIndex] = local;
        },
      };
    };

    const explore = async (startIndex: number) => {
      const searcher = searcherOf(
        (seed + startIndex * START_SEED_STEP) >>> 0,
        startProgress(startIndex),
      );

      let best = await searcher.settled(start);

      let rounds = SEARCH_ROUNDS;

      for (let round = 0; round < rounds; round += 1) {
        const before = best.set;
        const boost = searcher.sparring.boost();

        if (options.equipment) best = await searcher.searchEquipment(best);

        if (options.skills) best = await searcher.searchSkills(best);

        if (best.set === before) break;

        best = await searcher.settled(best.set);

        if (round === 0 && searcher.sparring.boost() > boost)
          rounds += EXTRA_ROUNDS;
      }

      searching[startIndex] = Infinity;

      return { set: best.set, searcher };
    };

    const explored = await Promise.all(
      Array.from({ length: starts }, (_, startIndex) => explore(startIndex)),
    );

    const candidates = uniqBy(explored, ({ set }) => encodeEquipmentSet(set));

    const picked =
      candidates.length > 1
        ? await Promise.all(
            candidates.map(async (candidate) => ({
              candidate,
              score: await simulateWith(
                candidate.set,
                CONFIRM_RUNS,
                seed + PICK_SEED,
                plainFightersOf,
              ),
            })),
          ).then(
            (scoredCandidates) =>
              orderBy(
                scoredCandidates,
                [({ score }) => score.score],
                ["desc"],
              )[0]?.candidate,
          )
        : candidates[0];

    if (!picked) throw new SearchAborted();

    const { searcher } = picked;

    stage = Math.max(stage, starts * startStages);

    const tuned = options.mastery
      ? await tuneMastery(picked.set, searcher.fightersOf)
      : picked.set;

    const playable = options.mastery ? withFallback(worn, "queue") : worn;

    const reviewed = await reviewBuild(playable, tuned, {
      ...skillContext,
      locked,
      maxItemChanges: options.equipment ? options.maxItemChanges : null,
      score: (set) =>
        simulateWith(set, CONFIRM_RUNS, seed + 2, searcher.fightersOf),
      onStep: (share) => report("review", share),
    });

    const found = reviewed.set;

    facts.droppedChanges = reviewed.dropped;
    finish("review");

    report("confirm", 0);

    const verdict = await searcher.sparring.confirm(
      wearing,
      found,
      (set, against) => simulateWith(set, CONFIRM_RUNS, seed + 1, against),
    );

    finish("confirm");

    const alternatives =
      options.equipment && options.maxItemChanges === null
        ? await alternativesTo(searcher, found)
        : [];

    if (options.equipment) finish("availability");

    const kept = options.withoutBlessings ? (["blessing"] as const) : [];

    const withKept = (set: EquipmentSet) => ({
      ...set,
      items: { ...set.items, ...pick(input.set.items, kept) },
      upgrades: { ...set.upgrades, ...pick(input.set.upgrades, kept) },
    });

    return {
      set: withKept(found),
      alternatives: alternatives.map((alternative) => ({
        ...alternative,
        set: withKept(alternative.set),
      })),
      ...verdict,
      improves:
        facts.unwearableItems > 0 || facts.skippedItems > 0 || verdict.improves,
      runs: CONFIRM_RUNS,
      facts,
    };
  };

  try {
    return await search();
  } catch (error) {
    stopped = true;

    if (error instanceof SearchAborted) return null;

    throw error;
  }
};
