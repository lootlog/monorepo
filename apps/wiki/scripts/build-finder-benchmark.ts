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
import { BUILD_SLOTS, loadBuildPool } from "@/lib/build-finder/build-pool";
import {
  DEFAULT_BUILD_SETTINGS,
  DEFAULT_ITEM_FILTERS,
} from "@/lib/build-finder/build-settings";
import {
  BUILD_SEARCH_STARTS,
  findBuild,
} from "@/lib/build-finder/build-search";
import {
  countFights,
  fightScore,
  learnsAi,
  withSettledAi,
} from "@/lib/fight/fight-run";
import type { FightScorer, FightSettler } from "@/lib/fight/fight-scorer";
import { setFighterProfile } from "@/lib/fight/fighter-profile";
import {
  loadFighterProfile,
  loadSetItems,
} from "@/lib/fight/load-fighter-profile";
import { loadSkillTree } from "@/lib/skills/skill-tree";

const SCENARIOS = [
  ["43", "h-poison", "b-wound-wound"],
  ["43", "p-fire", "t-fire"],
  ["114", "h-poison", "b-wound-wound"],
  ["114", "p-fire", "t-fire"],
  ["114", "t-fire", "p-fire"],
  ["114", "b-wound-wound", "h-poison"],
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

const VERDICT_SEED = 424_242;

const REFERENCE_FILE = new URL(
  "../src/lib/build-finder/reference-builds.json",
  import.meta.url,
);

type BenchmarkRow = {
  readonly scenario: string;
  readonly seed: number;
  readonly seconds: number;
  readonly simulations: number;
  readonly start: number;
  readonly found: number;
  readonly set: string;
};

const catalogUrl = Bun.env.CATALOG_API_URL;

if (!catalogUrl) {
  throw new Error(
    "Usage: CATALOG_API_URL=<catalog url> bun scripts/build-finder-benchmark.ts [--out <file>] [--compare <file>]",
  );
}

const settle: FightSettler = (fighters) =>
  Promise.resolve(learnsAi(fighters) ? withSettledAi(fighters) : fighters);

const runScenario = async (
  level: string,
  mine: string,
  opponent: string,
  seed: number,
): Promise<BenchmarkRow> => {
  configureApiClients({ catalog: { baseUrl: catalogUrl } });

  const queryClient = new QueryClient({
    defaultOptions: { queries: { staleTime: Infinity, retry: 2 } },
  });

  const references: Record<string, Record<string, string>> = await Bun.file(
    REFERENCE_FILE,
  ).json();

  const set = decodeEquipmentSet(references[level]?.[mine] ?? "");
  const rival = decodeEquipmentSet(references[level]?.[opponent] ?? "");
  const rivalProfile = await loadFighterProfile(queryClient, rival);

  if (!rivalProfile || !set.profession) {
    throw new Error(`No reference builds for ${level} ${mine} ${opponent}.`);
  }

  const filters = () => DEFAULT_ITEM_FILTERS;

  const [tree, pool, { hits: symbols }] = await Promise.all([
    loadSkillTree(set.profession),
    loadBuildPool(queryClient, set, BUILD_SLOTS, filters),
    queryClient.fetchQuery(getGetItemsQueryOptions(socketItemsQuery)),
  ]);

  const itemsById = new Map([
    ...(await loadSetItems(queryClient, set)),
    ...[...pool.values()].flat().map((item) => [item.id, item] as const),
  ]);

  let simulations = 0;

  const score: FightScorer = async (unsettled, runs, runSeed) => {
    const fighters = await settle(unsettled);

    simulations += runs;

    return (
      fighters && fightScore([countFights(fighters, runSeed, 0, runs)], runs)
    );
  };

  const fight = {
    names: { mine: "mine", opponent: "opponent" },
    levelAdvantage: DEFAULT_BUILD_SETTINGS.levelAdvantage,
    starter: DEFAULT_BUILD_SETTINGS.starter,
  };

  const startedAt = performance.now();

  const proposal = await findBuild(
    { set, opponent: rivalProfile, pool, itemsById, symbols, tree, ...fight },
    {
      ...DEFAULT_BUILD_SETTINGS,
      skills: false,
      mastery: false,
      itemFilters: filters,
      seed,
      starts: BUILD_SEARCH_STARTS,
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

    const fighters =
      mineProfile &&
      (await settle({ mine: mineProfile, opponent: rivalProfile, ...fight }));

    return fighters
      ? fightScore(
          [countFights(fighters, VERDICT_SEED, 0, VERDICT_RUNS)],
          VERDICT_RUNS,
        ).winRate
      : 0;
  };

  const found = proposal?.set ?? set;

  return {
    scenario: `${level} ${mine}-${opponent}`,
    seed,
    seconds: Math.round(seconds),
    simulations,
    start: await winRateOf(set),
    found: await winRateOf(found),
    set: encodeEquipmentSet(found),
  };
};

const optionOf = (name: string) => {
  const index = Bun.argv.indexOf(name);

  return index === -1 ? undefined : Bun.argv[index + 1];
};

const print = (line: string) => process.stdout.write(`${line}\n`);

const percent = (share: number) => (share * 100).toFixed(1).padStart(5);

const keyOf = (row: Pick<BenchmarkRow, "scenario" | "seed">) =>
  `${row.scenario} #${row.seed}`;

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
    const gain = previous ? row.found - previous.found : undefined;

    print(
      [
        keyOf(row).padEnd(16),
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
