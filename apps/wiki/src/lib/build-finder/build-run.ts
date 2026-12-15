import type { QueryClient } from "@tanstack/react-query";
import { getCatalogControllerGetItemsQueryOptions } from "@lootlog/client/catalog";
import { socketItemsQuery } from "@/hooks/use-socket-items";
import type { BuildSettings } from "./build-settings";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { startFightScorer } from "@/lib/fight/fight-scorer";
import { setFighterProfile } from "@/lib/fight/fighter-profile";
import { wornItemsOf } from "@/hooks/use-worn-items";
import {
  BUILD_SLOTS,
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
  type BuildSearchPhase,
  BUILD_SEARCH_STARTS,
  buildSearchStages,
  findBuild,
} from "./build-search";

export const BUILD_RIVALS = ["opponent", "references"] as const;

export type BuildRival = (typeof BUILD_RIVALS)[number];

export type BuildRunPhase = "pool" | BuildSearchPhase | "substitutes";

export type BuildSearchFailure = "aborted" | "failed" | "noItems";

export type BuildRunProgress = {
  readonly phase: BuildRunPhase;
  readonly stages: readonly BuildRunPhase[];
  readonly stage: number;
  readonly share: number;
  readonly variants: number;
  readonly simulations: number;
  readonly isLearning: boolean;
};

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
): Promise<BuildRun | BuildSearchFailure> => {
  const searchStages = buildSearchStages(settings, BUILD_SEARCH_STARTS);

  const stages: readonly BuildRunPhase[] = [
    "pool",
    ...searchStages,
    ...(input.roster.length > 0 ? (["substitutes"] as const) : []),
  ];

  let shown: BuildRunProgress = {
    phase: "pool",
    stages,
    stage: 0,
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

  if (pool.size > 0 && [...pool.values()].every((items) => items.length === 0))
    return "noItems";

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
      starts: BUILD_SEARCH_STARTS,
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
          stage: 1 + progress.stage,
          share: (1 + progress.share * searchStages.length) / stages.length,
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
            settings.equipment &&
            settings.maxItemChanges === null &&
            proposal.improves
              ? await findBuild(
                  { ...search, set: proposal.set, itemsById, opponent },
                  {
                    ...settings,
                    itemFilters,
                    skills: false,
                    mastery: false,
                    seed: context.seed,
                    starts: 1,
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
            stage: stages.length - 1,
            share: (stages.length - 1 + share) / stages.length,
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
