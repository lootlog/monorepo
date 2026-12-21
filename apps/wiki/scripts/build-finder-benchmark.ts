import { referenceCatalog } from "./reference-refresh";
import { referenceRoster } from "@/lib/build-finder/reference-builds";
import { availableParallelism } from "node:os";
import { QueryClient } from "@tanstack/react-query";
import { configureApiClients } from "@lootlog/client/transport";
import { getGetItemsQueryOptions } from "@lootlog/client/catalog";
import {
  decodeEquipmentSet,
  encodeEquipmentSet,
  type EquipmentSet,
} from "@lootlog/domain/equipment-set";
import { socketItemsQuery } from "@/hooks/use-socket-items";
import { wornItemsOf } from "@/hooks/use-worn-items";
import {
  BUILD_SLOTS,
  buildPool,
  loadBuildPool,
} from "@/lib/build-finder/build-pool";
import {
  DEFAULT_BUILD_SETTINGS,
  DEFAULT_ITEM_FILTERS,
} from "@/lib/build-finder/build-settings";
import {
  BUILD_SEARCH_STARTS,
  findBuild,
} from "@/lib/build-finder/build-search";
import { localScore, settle } from "./local-fight-scorer";
import type { FightScorer } from "@/lib/fight/fight-scorer";
import { setFighterProfile } from "@/lib/fight/fighter-profile";
import {
  loadFighterProfile,
  loadSetItems,
} from "@/lib/fight/load-fighter-profile";
import { loadSkillTree } from "@/lib/skills/skill-tree";

const SCENARIOS = [
  ["43", "h-physical", "b-physical-physical"],
  ["114", "p-fire", "t-fire"],
  ["167", "h-poison", "b-wound-wound"],
  ["217", "p-fire", "t-fire"],
  ["244", "b-wound-wound", "p-fire"],
  ["300", "b-wound-wound", "p-fire"],
  ["190", "b-wound-wound", "h-poison"],
  ["190", "p-fire", "t-fire"],
  ["190", "t-fire", "p-fire"],
  ["271", "b-wound-wound", "h-poison"],
  ["271", "h-poison", "b-wound-wound"],
  ["271", "m-fire", "w-2h-physical"],
  ["271", "t-fire", "p-fire"],
  ["271", "w-2h-physical", "m-fire"],
] as const;

const SEEDS = [7, 11];

const VERDICT_RUNS = 5000;

const VERDICT_SEED = 981_673;

const REFERENCE_FILE = new URL(
  "../src/lib/build-finder/reference-builds.json",
  import.meta.url,
);

type BenchmarkRow = {
  readonly scenario: string;
  readonly seed: number;
  readonly verdictSeed: number;
  readonly poolSeconds: number;
  readonly quick: boolean;
  readonly seconds: number;
  readonly simulations: number;
  readonly applied: number;
  readonly start: number;
  readonly found: number;
  readonly set: string;
};

const catalogUrl = Bun.env.CATALOG_API_URL;

const snapshot = Bun.env.BUILD_BENCH_ITEMS;

const filters = () => DEFAULT_ITEM_FILTERS;

const candidates = async (set: EquipmentSet, rival: EquipmentSet) => {
  if (snapshot && rival.profession) {
    const { itemsById, symbols, wornOf } = referenceCatalog(
      await Bun.file(snapshot).json(),
    );

    const rivalProfile = setFighterProfile(
      rival,
      wornOf(rival),
      await loadSkillTree(rival.profession),
    );

    const roster = referenceRoster(set.level);

    const pool = new Map(
      BUILD_SLOTS.map((slot) => {
        const ids = new Set(roster.map((entry) => entry.set.items[slot]));
        const items = [...ids].flatMap((id) => itemsById.get(id ?? -1) ?? []);

        return [
          slot,
          buildPool(items, filters(), {}, slot, set.level),
        ] as const;
      }),
    );

    return { pool, itemsById, symbols, rivalProfile };
  }

  if (!catalogUrl)
    throw new Error(
      "Provide BUILD_BENCH_ITEMS for a fixed league pool or CATALOG_API_URL for live search.",
    );
  configureApiClients({ catalog: { baseUrl: catalogUrl } });

  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: 2 } },
  });

  const rivalProfile = await loadFighterProfile(queryClient, rival);
  const pool = await loadBuildPool(queryClient, set, BUILD_SLOTS, filters);

  const { hits: symbols } = await queryClient.fetchQuery(
    getGetItemsQueryOptions(socketItemsQuery),
  );

  const itemsById = new Map([
    ...(await loadSetItems(queryClient, set)),
    ...[...pool.values()].flat().map((item) => [item.id, item] as const),
  ]);

  return { pool, itemsById, symbols, rivalProfile };
};

const runScenario = async (
  level: string,
  mine: string,
  opponent: string,
  seed: number,
): Promise<BenchmarkRow> => {
  const references: Record<string, Record<string, string>> = await Bun.file(
    REFERENCE_FILE,
  ).json();

  const set = decodeEquipmentSet(references[level]?.[mine] ?? "");
  const rival = decodeEquipmentSet(references[level]?.[opponent] ?? "");

  const requestAt = performance.now();

  const { pool, itemsById, symbols, rivalProfile } = await candidates(
    set,
    rival,
  );

  const poolSeconds = (performance.now() - requestAt) / 1000;

  if (!rivalProfile || !set.profession) {
    throw new Error(`No reference builds for ${level} ${mine} ${opponent}.`);
  }

  const tree = await loadSkillTree(set.profession);

  let simulations = 0;

  const score: FightScorer = (unsettled, runs, runSeed) => {
    simulations += runs;

    return localScore(unsettled, runs, runSeed);
  };

  const fight = {
    names: { mine: "mine", opponent: "opponent" },
    levelAdvantage: DEFAULT_BUILD_SETTINGS.levelAdvantage,
    starter: DEFAULT_BUILD_SETTINGS.starter,
  };

  const startedAt = performance.now();

  const quick = Bun.env.BUILD_BENCH_QUICK === "1";

  const proposal = await findBuild(
    { set, opponent: rivalProfile, pool, itemsById, symbols, tree, ...fight },
    {
      ...DEFAULT_BUILD_SETTINGS,
      skills: false,
      mastery: false,
      itemFilters: filters,
      seed,
      starts: quick ? 1 : BUILD_SEARCH_STARTS,
      score,
      settle,
      onProgress: () => {},
    },
  );

  const seconds = (performance.now() - startedAt) / 1000;

  const winRateOf = async (built: EquipmentSet) => {
    const mineProfile = setFighterProfile(
      built,
      wornItemsOf({ set: built, itemsById, symbols }),
      tree,
    );

    const result =
      mineProfile &&
      (await localScore(
        { mine: mineProfile, opponent: rivalProfile, ...fight },
        VERDICT_RUNS,
        VERDICT_SEED,
      ));

    if (!result) throw new Error("Unable to validate candidate");

    return result.winRate;
  };

  if (!proposal) throw new Error("Search aborted");
  const found = proposal.set;
  const start = await winRateOf(set);
  const winRate = await winRateOf(found);

  return {
    scenario: `${snapshot ? "league " : ""}${level} ${mine}-${opponent}`,
    seed,
    quick,
    verdictSeed: VERDICT_SEED,
    poolSeconds,
    seconds: Number(seconds.toFixed(2)),
    simulations,
    start,
    found: winRate,
    applied: proposal.improves ? winRate : start,
    set: encodeEquipmentSet(found),
  };
};

const optionOf = (name: string) => {
  const index = Bun.argv.indexOf(name);

  return index === -1 ? undefined : Bun.argv[index + 1];
};

const print = (line: string) => process.stdout.write(`${line}\n`);

const percent = (share: number) => (share * 100).toFixed(1).padStart(5);

const keyOf = (row: Pick<BenchmarkRow, "scenario" | "seed" | "verdictSeed">) =>
  `${row.scenario} #${row.seed}/${row.verdictSeed}`;

const runAll = async () => {
  const jobs = SCENARIOS.flatMap(([level, mine, opponent]) =>
    SEEDS.map((seed) => [level, mine, opponent, String(seed)]),
  );

  const rows: BenchmarkRow[] = [];
  const queue = [...jobs];

  const worker = async () => {
    for (let job = queue.shift(); job; job = queue.shift()) {
      const child = Bun.spawn(["bun", import.meta.path, "--scenario", ...job], {
        env: Bun.env,
        stdout: "pipe",
        stderr: "inherit",
      });

      const [output, exitCode] = await Promise.all([
        new Response(child.stdout).text(),
        child.exited,
      ]);

      if (exitCode !== 0) {
        throw new Error(`Scenario ${job.join(" ")} failed.`);
      }

      const row: BenchmarkRow = JSON.parse(output);

      rows.push(row);
      console.error(`done ${rows.length}/${jobs.length}`);
    }
  };

  await Promise.all(
    Array.from({ length: Math.max(1, availableParallelism() - 2) }, worker),
  );

  return rows.sort((first, second) =>
    keyOf(first).localeCompare(keyOf(second)),
  );
};

const report = (
  rows: readonly BenchmarkRow[],
  baseline: readonly BenchmarkRow[],
) => {
  const before = new Map(baseline.map((row) => [keyOf(row), row]));

  const gains = rows.flatMap((row) => {
    const previous = before.get(keyOf(row));

    const gain = previous
      ? row.applied - (previous.applied ?? previous.found)
      : undefined;

    print(
      [
        keyOf(row).padEnd(16),
        row.quick ? "quick" : "full",
        `pool ${row.poolSeconds.toFixed(3)}s`,
        "applied " + percent(row.applied),
        `start ${percent(row.start)}`,
        `found ${percent(row.found)}`,
        `${row.seconds}s`.padStart(6),
        `${Math.round(row.simulations / 1000)}k fights`.padStart(12),
        gain === undefined ? "" : `gain ${percent(gain)}`,
        previous
          ? `cost ×${(row.simulations / previous.simulations).toFixed(2)}`
          : "",
      ].join("  "),
    );

    return previous
      ? [{ gain, cost: row.simulations / previous.simulations }]
      : [];
  });

  if (gains.length === 0) return;

  const mean = (values: readonly number[]) =>
    values.reduce((sum, value) => sum + value, 0) / values.length;

  print(
    [
      `compared ${gains.length}`,
      `mean gain ${percent(mean(gains.map(({ gain }) => gain ?? 0)))} pp`,
      `better ${gains.filter(({ gain }) => (gain ?? 0) > 0.01).length}`,
      `worse ${gains.filter(({ gain }) => (gain ?? 0) < -0.01).length}`,
      `cost ×${mean(gains.map(({ cost }) => cost)).toFixed(2)}`,
    ].join("  "),
  );
};

const scenarioIndex = Bun.argv.indexOf("--scenario");

if (scenarioIndex === -1) {
  const rows = await runAll();
  const out = optionOf("--out");
  const compare = optionOf("--compare");

  if (out) await Bun.write(out, `${JSON.stringify(rows, null, 2)}\n`);

  report(rows, compare ? await Bun.file(compare).json() : []);
} else {
  const [level = "", mine = "", opponent = "", seed = "0"] = Bun.argv.slice(
    scenarioIndex + 1,
  );

  print(JSON.stringify(await runScenario(level, mine, opponent, Number(seed))));
}
