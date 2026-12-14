import type { QueryClient } from "@tanstack/react-query";
import { getCatalogControllerGetItemsQueryOptions } from "@lootlog/client/catalog";
import { socketItemsQuery } from "@/hooks/use-socket-items";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { MAX_UPGRADE_LEVEL } from "@lootlog/domain/item-upgrade";
import {
  DEFAULT_FIGHT_STARTER,
  type FightStarter,
} from "@/lib/fight/fight-run";
import { startFightScorer } from "@/lib/fight/fight-scorer";
import { setFighterProfile } from "@/lib/fight/fighter-profile";
import { wornItemsOf } from "@/hooks/use-worn-items";
import {
  BUILD_SLOTS,
  type BuildItemFilters,
  type BuildItemRules,
  type BuildPool,
  loadBuildPool,
  slotItemFilters,
} from "./build-pool";
import { rosterScorer } from "./build-roster";
import {
  type BuildMatchup,
  findMatchups,
  type RosterOpponent,
} from "./build-substitutes";
import {
  type BuildProposal,
  type BuildSearchInput,
  type BuildSearchOptions,
  type BuildSearchPhase,
  buildSearchStages,
  DEFAULT_BUILD_RUNS,
  findBuild,
} from "./build-search";

export const BUILD_RIVALS = ["opponent", "references"] as const;

export type BuildRival = (typeof BUILD_RIVALS)[number];

export type BuildSettings = BuildSearchOptions & {
  readonly items: BuildItemRules;
  readonly levelAdvantage: boolean;
  readonly starter: FightStarter;
};

export const DEFAULT_ITEM_FILTERS: BuildItemFilters = {
  withoutEvents: false,
  withoutRetired: true,
  excludedSources: [],
  rarities: [],
  minLevel: null,
  maxLevel: null,
};

export const DEFAULT_BUILD_SETTINGS: BuildSettings = {
  equipment: true,
  skills: true,
  mastery: true,
  items: { all: DEFAULT_ITEM_FILTERS, slots: {} },
  upgrade: MAX_UPGRADE_LEVEL,
  lockedSlots: [],
  withoutBlessings: false,
  runs: DEFAULT_BUILD_RUNS,
  levelAdvantage: true,
  starter: DEFAULT_FIGHT_STARTER,
};

export type BuildRunPhase = "pool" | BuildSearchPhase | "substitutes";

export type BuildRunProgress = {
  readonly phase: BuildRunPhase;
  readonly phases: readonly BuildRunPhase[];
  readonly share: number;
  readonly variants: number;
  readonly simulations: number;
  readonly isLearning: boolean;
};

const buildRunPhases = (
  settings: Pick<BuildSettings, "equipment" | "skills" | "mastery">,
  hasRoster: boolean,
): BuildRunPhase[] => [
  ...new Set<BuildRunPhase>([
    "pool",
    ...buildSearchStages(settings),
    ...(hasRoster ? (["substitutes"] as const) : []),
  ]),
];

export type BuildRun = {
  readonly from: EquipmentSet;
  readonly proposal: BuildProposal;
  readonly matchups: readonly BuildMatchup[];
  readonly workers: number;
  readonly seconds: number;
  readonly itemsById: BuildSearchInput["itemsById"];
};

const NO_POOL: BuildPool = new Map();

const SUBSTITUTE_SEED = 3;

export const runBuildSearch = async (
  input: Omit<
    BuildSearchInput,
    "pool" | "levelAdvantage" | "starter" | "symbols"
  > & { readonly roster: readonly RosterOpponent[] },
  settings: BuildSettings,
  context: {
    readonly queryClient: QueryClient;
    readonly signal: AbortSignal;
    readonly seed: number;
    readonly onProgress: (progress: BuildRunProgress) => void;
  },
): Promise<BuildRun | "aborted" | "failed"> => {
  const searchStages = buildSearchStages(settings).length;
  const hasRoster = input.roster.length > 0;
  const stages = 1 + searchStages + (hasRoster ? 1 : 0);

  let shown: BuildRunProgress = {
    phase: "pool",
    phases: buildRunPhases(settings, hasRoster),
    share: 0,
    variants: 0,
    simulations: 0,
    isLearning: false,
  };

  const show = (progress: BuildRunProgress) => {
    shown = progress;
    context.onProgress(progress);
  };

  show(shown);

  const itemFilters = (slotId: (typeof BUILD_SLOTS)[number]) =>
    slotItemFilters(settings.items, slotId);

  const pool = settings.equipment
    ? await loadBuildPool(
        context.queryClient,
        input.set,
        BUILD_SLOTS.filter(
          (slotId) =>
            !settings.lockedSlots.includes(slotId) &&
            !(settings.withoutBlessings && slotId === "blessing"),
        ),
        itemFilters,
      ).catch(() => null)
    : NO_POOL;

  const symbols = settings.equipment
    ? await context.queryClient
        .fetchQuery(getCatalogControllerGetItemsQueryOptions(socketItemsQuery))
        .then(({ hits }) => hits)
        .catch(() => null)
    : [];

  if (context.signal.aborted) return "aborted";

  if (!pool || !symbols) return "failed";

  const scorer = startFightScorer(context.signal, (isLearning) =>
    show({ ...shown, isLearning }),
  );

  const startedAt = performance.now();

  const fight = {
    levelAdvantage: settings.levelAdvantage,
    starter: settings.starter,
  };

  const itemsById = new Map([
    ...input.itemsById,
    ...[...pool.values()].flat().map((item) => [item.id, item] as const),
  ]);

  const search = { ...input, pool, symbols, ...fight };

  const found = async (): Promise<Omit<
    BuildRun,
    "workers" | "seconds"
  > | null> => {
    const proposal = await findBuild(search, {
      ...settings,
      itemFilters,
      seed: context.seed,
      ...(input.roster.length > 0
        ? rosterScorer(
            input.roster.map(({ profile }) => profile),
            scorer,
          )
        : scorer),
      onProgress: (progress) =>
        show({
          ...shown,
          ...progress,
          share: (1 + progress.share * searchStages) / stages,
        }),
    });

    if (!proposal) return null;

    const matchups = await findMatchups(
      input.roster,
      { worn: input.set, found: proposal.set },
      {
        score: (set, opponent, runs) => {
          const mine = setFighterProfile(
            set,
            wornItemsOf({ set, itemsById, symbols }),
            input.tree,
          );

          return mine
            ? scorer.score(
                { mine, opponent, names: input.names, ...fight },
                runs,
                context.seed + SUBSTITUTE_SEED,
              )
            : Promise.resolve(null);
        },
        tailor: async (opponent) => {
          const tailored =
            settings.equipment && proposal.improves
              ? await findBuild(
                  { ...search, set: proposal.set, itemsById, opponent },
                  {
                    ...settings,
                    itemFilters,
                    skills: false,
                    mastery: false,
                    seed: context.seed,
                    ...scorer,
                    onProgress: () => {},
                  },
                )
              : null;

          return tailored?.improves ? tailored.set : null;
        },
        onStep: (share) =>
          show({
            ...shown,
            phase: "substitutes",
            share: (stages - 1 + share) / stages,
          }),
      },
    );

    return matchups && { from: input.set, proposal, matchups, itemsById };
  };

  const run = await found()
    .catch(() => "failed" as const)
    .finally(scorer.close);

  if (run === "failed") return run;

  return run
    ? {
        ...run,
        workers: scorer.workers,
        seconds: (performance.now() - startedAt) / 1000,
      }
    : "aborted";
};
