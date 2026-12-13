import type { QueryClient } from "@tanstack/react-query";
import { getCatalogControllerGetItemsQueryOptions } from "@lootlog/client/catalog";
import { socketItemsQuery } from "@/hooks/use-socket-items";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { MAX_UPGRADE_LEVEL } from "@lootlog/domain/item-upgrade";
import { startFightScorer } from "@/lib/fight/fight-scorer";
import {
  BUILD_SLOTS,
  type BuildItemFilters,
  type BuildPool,
  loadBuildPool,
} from "./build-pool";
import {
  type BuildProposal,
  type BuildSearchInput,
  type BuildSearchOptions,
  type BuildSearchProgress,
  DEFAULT_BUILD_RUNS,
  findBuild,
} from "./build-search";

export type BuildSettings = BuildItemFilters &
  BuildSearchOptions & { readonly levelAdvantage: boolean };

export const DEFAULT_BUILD_SETTINGS: BuildSettings = {
  equipment: true,
  skills: true,
  mastery: true,
  withoutEvents: false,
  excludedSources: [],
  rarities: [],
  upgrade: MAX_UPGRADE_LEVEL,
  lockedSlots: [],
  withoutBlessings: false,
  runs: DEFAULT_BUILD_RUNS,
  levelAdvantage: true,
};

type BuildStageProgress =
  | BuildSearchProgress
  | {
      readonly phase: "pool";
      readonly share: 0;
      readonly variants: 0;
      readonly simulations: 0;
    };

export type BuildRunProgress = BuildStageProgress & {
  readonly isLearning: boolean;
};

export type BuildRun = {
  readonly from: EquipmentSet;
  readonly proposal: BuildProposal;
  readonly workers: number;
  readonly seconds: number;
  readonly itemsById: BuildSearchInput["itemsById"];
};

const NO_POOL: BuildPool = new Map();

export const runBuildSearch = async (
  input: Omit<BuildSearchInput, "pool" | "levelAdvantage" | "symbols">,
  settings: BuildSettings,
  context: {
    readonly queryClient: QueryClient;
    readonly signal: AbortSignal;
    readonly seed: number;
    readonly onProgress: (progress: BuildRunProgress) => void;
  },
): Promise<BuildRun | "aborted" | "failed"> => {
  let shown: BuildRunProgress = {
    phase: "pool",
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

  const pool = settings.equipment
    ? await loadBuildPool(
        context.queryClient,
        input.set,
        BUILD_SLOTS.filter(
          (slotId) =>
            !settings.lockedSlots.includes(slotId) &&
            !(settings.withoutBlessings && slotId === "blessing"),
        ),
        settings,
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

  const proposal = await findBuild(
    { ...input, pool, symbols, levelAdvantage: settings.levelAdvantage },
    {
      ...settings,
      seed: context.seed,
      score: scorer.score,
      settle: scorer.settle,
      onProgress: (progress) =>
        show({ ...progress, isLearning: shown.isLearning }),
    },
  )
    .catch(() => "failed" as const)
    .finally(scorer.close);

  if (proposal === "failed") return proposal;

  return proposal
    ? {
        from: input.set,
        proposal,
        workers: scorer.workers,
        seconds: (performance.now() - startedAt) / 1000,
        itemsById: new Map([
          ...input.itemsById,
          ...[...pool.values()].flat().map((item) => [item.id, item] as const),
        ]),
      }
    : "aborted";
};
