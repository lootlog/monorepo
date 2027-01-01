import type { FightGuide } from "@/lib/fight/fight-guide";
import { practiceRivals } from "@/lib/fight/practice-rivals";
import type { QueryClient } from "@tanstack/react-query";
import { getGetItemsQueryOptions } from "@lootlog/client/catalog";
import { socketItemsQuery } from "@/hooks/use-socket-items";
import { setForFight } from "@/lib/fight/fight-conditions";
import type { BuildSettings } from "./build-settings";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import { startFightScorer } from "@/lib/fight/fight-scorer";
import { setFighterProfile } from "@/lib/fight/fighter-profile";
import { hasSocketSymbol, wornItemsOf } from "@/hooks/use-worn-items";
import {
  BUILD_SLOTS,
  type BuildPool,
  hasBuildEquipment,
  loadBuildPool,
  slotItemFilters,
} from "./build-pool";
import { rosterScorer } from "./build-roster";
import {
  type BuildMatchup,
  type BuildSubstitute,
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

export type BuildRunPhase = "pool" | BuildSearchPhase | "substitutes" | "guide";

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
  readonly guides?: readonly (FightGuide | null)[];
  readonly from: EquipmentSet;
  readonly generated?: boolean;
  readonly proposal: BuildProposal;
  readonly matchups: readonly BuildMatchup[];
  readonly workers: number;
  readonly seconds: number;
  readonly timing?: { pool: number; workers: number };
  readonly itemsById: BuildSearchInput["itemsById"];
};

const NO_POOL: BuildPool = new Map();

const SUBSTITUTE_SEED = 4;

const SCREEN_SEED = 5;

export const recommendedBuild = (
  run: Pick<BuildRun, "from" | "generated" | "proposal">,
) => (run.generated || run.proposal.improves ? run.proposal.set : run.from);

export const runBuildSearch = async (
  input: Omit<
    BuildSearchInput,
    "pool" | "levelAdvantage" | "starter" | "symbols"
  > & { readonly roster: readonly RosterOpponent[] },
  chosen: BuildSettings,
  context: {
    readonly startedAt: number;
    readonly queryClient: QueryClient;
    readonly signal: AbortSignal;
    readonly seed: number;
    readonly onProgress: (progress: BuildRunProgress) => void;
  },
): Promise<BuildRun | BuildSearchFailure> => {
  const settings = chosen.startFromScratch
    ? { ...chosen, lockedSlots: [], maxItemChanges: null }
    : chosen;

  const starts = settings.quickSearch ? 1 : BUILD_SEARCH_STARTS;

  const searchStages = buildSearchStages(settings, starts);

  const stages: readonly BuildRunPhase[] = [
    "pool",
    ...searchStages,
    ...(input.roster.length > 0 ? (["substitutes"] as const) : []),
    "guide",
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

  const poolStart = performance.now();

  const [pool, symbols] = await Promise.all([
    settings.equipment
      ? loadBuildPool(
          context.queryClient,
          input.set,
          BUILD_SLOTS.filter(
            (slotId) =>
              !settings.lockedSlots.includes(slotId) &&
              !(settings.withoutBlessings && slotId === "blessing"),
          ),
          itemFilters,
        ).catch(() => null)
      : NO_POOL,

    settings.equipment || settings.symbols || hasSocketSymbol(input.set)
      ? context.queryClient
          .fetchQuery(getGetItemsQueryOptions(socketItemsQuery))
          .then(({ hits }) => hits)
          .catch(() => null)
      : [],
  ]);

  const poolSeconds = (performance.now() - poolStart) / 1000;

  if (context.signal.aborted) return "aborted";

  if (!pool || !symbols) return "failed";

  if (!hasBuildEquipment(pool, setForFight(input.set, settings).items))
    return "noItems";

  const scorer = startFightScorer(
    context.signal,
    (isLearning) => show({ ...shown, isLearning }),
    practiceRivals(context.queryClient),
  );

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
    let swaps: readonly BuildSubstitute[] = [];

    const proposal = await findBuild(search, {
      onSubstitutes: input.roster.length
        ? (sets) => {
            swaps = sets;
          }
        : undefined,
      ...settings,
      itemFilters,
      seed: context.seed,
      starts,
      explainChanges: true,
      ...(input.roster.length > 0
        ? rosterScorer(
            input.roster.map(({ profile }) => profile),
            scorer,
            settings.opponentCounts,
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

    const generated =
      settings.startFromScratch === true &&
      Object.keys(proposal.set.items).length > 0;

    const profiles = new WeakMap<
      EquipmentSet,
      NonNullable<ReturnType<typeof setFighterProfile>>
    >();

    const profileOf = (build: EquipmentSet) => {
      const known = profiles.get(build);

      if (known) return known;

      const set = setForFight(build, settings);

      const profile = setFighterProfile(
        set,
        wornItemsOf({ set, itemsById, symbols }),
        input.tree,
      );

      if (profile) profiles.set(build, profile);

      return profile;
    };

    const recommended = recommendedBuild({
      from: input.set,
      generated,
      proposal,
    });

    let simulations = proposal.facts.simulations;

    const matchups = await findMatchups(
      input.roster,
      {
        worn: input.set,
        found: recommended,
        swaps,
      },
      {
        score: (set, opponent, runs, screening) => {
          simulations += runs;
          const mine = profileOf(set);

          return mine
            ? scorer.score(
                { mine, opponent, names: input.names, ...fight },
                runs,
                context.seed + (screening ? SCREEN_SEED : SUBSTITUTE_SEED),
              )
            : Promise.resolve(null);
        },
        onStep: (share) =>
          show({
            ...shown,
            simulations,
            phase: "substitutes",
            stage: stages.length - 2,
            share: (stages.length - 2 + share) / stages.length,
          }),
      },
    );

    if (!matchups || context.signal.aborted) return null;

    show({
      ...shown,
      phase: "guide",
      stage: stages.length - 1,
      share: (stages.length - 1) / stages.length,
    });

    const mine = profileOf(recommended);

    const rivals = input.roster.length
      ? input.roster.map(({ profile }) => profile)
      : [input.opponent];

    const guides = mine
      ? await Promise.all(
          rivals.map((opponent) =>
            scorer
              .guide(
                { mine, opponent, names: input.names, ...fight },
                context.seed + SUBSTITUTE_SEED,
              )
              .catch(() => null),
          ),
        )
      : [];

    return context.signal.aborted
      ? null
      : {
          from: input.set,
          generated,
          proposal: { ...proposal, facts: { ...proposal.facts, simulations } },
          matchups,
          itemsById,
          guides,
        };
  };

  const run = await found()
    .catch(() => "failed" as const)
    .finally(scorer.close);

  if (run === "failed") return run;

  return run
    ? {
        ...run,
        workers: scorer.workers,
        timing: { pool: poolSeconds, workers: scorer.busySeconds() },
        seconds: (performance.now() - context.startedAt) / 1000,
      }
    : "aborted";
};
