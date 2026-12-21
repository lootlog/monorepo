import { availableParallelism } from "node:os";
import { QueryClient } from "@tanstack/react-query";
import { configureApiClients } from "@lootlog/client/transport";
import { getGetItemsQueryOptions } from "@lootlog/client/catalog";
import {
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
  encodeEquipmentSet,
  isCharacterLevel,
  type Profession,
} from "@lootlog/domain/equipment-set";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import { socketItemsQuery } from "@/hooks/use-socket-items";
import {
  BUILD_SLOTS,
  type BuildPool,
  loadBuildPool,
} from "@/lib/build-finder/build-pool";
import {
  REFERENCE_ARCHETYPES,
  type ReferenceArchetype,
} from "@/lib/build-finder/reference-archetypes";
import { REFERENCE_LEVELS } from "@/lib/build-finder/reference-builds";
import {
  trainReference,
  LEAGUE_ROUNDS,
  REFERENCE_ITEM_FILTERS,
} from "./reference-training";
import { startFightScorer } from "@/lib/fight/fight-scorer";
import {
  loadFighterProfile,
  loadSetItems,
} from "@/lib/fight/load-fighter-profile";
import { loadSkillTree } from "@/lib/skills/skill-tree";
import { refreshReferences } from "./reference-refresh";

const LEAGUE_FILE = new URL(
  "../src/lib/build-finder/reference-builds.json",
  import.meta.url,
);

const USAGE =
  "Usage: bun scripts/reference-builds.ts [--refresh <catalog.json> | set CATALOG_API_URL] [<level>...] [--workers <count>]";

const catalogUrl = Bun.env.CATALOG_API_URL;

const args = Bun.argv.slice(2);

const refreshAt = args.indexOf("--refresh");

const snapshot = refreshAt === -1 ? undefined : args[refreshAt + 1];

if (refreshAt === -1 ? !catalogUrl : !snapshot) throw new Error(USAGE);

if (catalogUrl) configureApiClients({ catalog: { baseUrl: catalogUrl } });

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: Infinity, retry: 2 } },
});

const workersAt = args.indexOf("--workers");

const workers =
  workersAt === -1
    ? Math.max(1, availableParallelism() - 1)
    : Number(args[workersAt + 1]);

const training = new AbortController();

const scorer = startFightScorer(training.signal, () => {}, undefined, workers);

const { score, settle } = scorer;

const trainLevel = async (level: number) => {
  const bare = (profession: Profession): EquipmentSet => ({
    ...EMPTY_EQUIPMENT_SET,
    profession,
    level,
  });

  const symbols = (
    await queryClient.fetchQuery(getGetItemsQueryOptions(socketItemsQuery))
  ).hits;

  const profilesOf = async (sets: readonly EquipmentSet[]) => {
    const profiles = await Promise.all(
      sets.map((set) => loadFighterProfile(queryClient, set)),
    );

    return profiles.filter((profile) => profile !== null);
  };

  type Contender = {
    readonly archetype: ReferenceArchetype;
    readonly pool: BuildPool;
    readonly set: EquipmentSet;
  };

  const contenderOf = async (
    archetype: ReferenceArchetype,
  ): Promise<Contender | null> => {
    const set = bare(archetype.profession);

    const pool = await loadBuildPool(
      queryClient,
      set,
      archetype.secondary === null
        ? BUILD_SLOTS.filter((slotId) => slotId !== "secondary")
        : BUILD_SLOTS,
      REFERENCE_ITEM_FILTERS,
      {
        weapon: archetype.weapon,
        ...(archetype.secondary && { secondary: archetype.secondary }),
      },
    );

    const missing = (["weapon", "secondary"] as const).filter(
      (slotId) =>
        (slotId === "weapon" || archetype.secondary !== null) &&
        (pool.get(slotId)?.length ?? 0) === 0,
    );

    if (missing.length > 0) {
      console.error(`${level} ${archetype.id}: no ${missing.join(", ")} items`);

      return null;
    }

    return { archetype, pool, set };
  };

  const improved = async (
    contender: Contender,
    rivals: readonly EquipmentSet[],
    round: number,
  ): Promise<Contender> => {
    const { archetype, pool, set } = contender;
    const opponents = await profilesOf(rivals);

    const proposal = await trainReference(
      {
        set,
        pool,
        symbols,
        itemsById: await loadSetItems(queryClient, set),
        tree: await loadSkillTree(archetype.profession),
      },
      opponents,
      { score, settle },
      round,
      () => {},
    );

    console.error(
      `${level} ${archetype.id} round ${round}: ${proposal?.current.winRate} -> ${proposal?.proposed.winRate}`,
    );

    const kept = proposal?.improves ? proposal.set : set;

    console.error(`${level} ${archetype.id}: ${encodeEquipmentSet(kept)}`);

    return { ...contender, set: kept };
  };

  const league = await Promise.all(
    (await Promise.all(REFERENCE_ARCHETYPES.map(contenderOf)))
      .filter((contender) => contender !== null)
      .map((contender) => improved(contender, [contender.set], 0)),
  );

  for (let round = 1; round <= LEAGUE_ROUNDS; round += 1) {
    for (const [index, contender] of league.entries()) {
      league[index] = await improved(
        contender,
        league.map(({ set }) => set),
        round,
      );
    }
  }

  const trained = new Set(league.map(({ set }) => set.profession));

  if (!PROFESSION_SHORTNAMES.every((profession) => trained.has(profession)))
    throw new Error(`Incomplete reference league at ${level}`);

  for (const { archetype, set } of league) {
    if (
      set.items.weapon === undefined ||
      (archetype.secondary !== null && set.items.secondary === undefined)
    ) {
      throw new Error(`${level} ${archetype.id}: left without its weapons`);
    }
  }

  return Object.fromEntries(
    league.map(({ archetype, set }) => [archetype.id, encodeEquipmentSet(set)]),
  );
};

const levels = args
  .filter((_, index) =>
    [workersAt, refreshAt].every(
      (flag) => flag === -1 || (index !== flag && index !== flag + 1),
    ),
  )
  .map(Number);

const queue = levels.length > 0 ? levels : [...REFERENCE_LEVELS];

if (!queue.every(isCharacterLevel) || !(workers >= 1)) throw new Error(USAGE);

const recorded = async (level: number, builds: Record<string, string>) => {
  const known: Record<string, Record<string, string>> = await Bun.file(
    LEAGUE_FILE,
  ).json();

  await Bun.write(
    LEAGUE_FILE,
    `${JSON.stringify({ ...known, [level]: builds }, null, 2)}\n`,
  );

  console.error(`level ${level} written`);
};

try {
  const catalog = snapshot ? await Bun.file(snapshot).json() : null;

  if (snapshot && !Array.isArray(catalog)) throw new Error(USAGE);

  for (const level of queue) {
    const builds = catalog
      ? await refreshReferences(level, catalog, scorer)
      : await trainLevel(level);

    if (!training.signal.aborted) await recorded(level, builds);
  }
} finally {
  training.abort();
}
