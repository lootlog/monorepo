import { availableParallelism } from "node:os";
import { QueryClient } from "@tanstack/react-query";
import { configureApiClients } from "@lootlog/client/transport";
import { getCatalogControllerGetItemsQueryOptions } from "@lootlog/client/catalog";
import {
  EMPTY_EQUIPMENT_SET,
  type EquipmentSet,
  encodeEquipmentSet,
  isCharacterLevel,
  type Profession,
} from "@lootlog/domain/equipment-set";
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
import { rosterScorer } from "@/lib/build-finder/build-roster";
import {
  DEFAULT_BUILD_SETTINGS,
  DEFAULT_ITEM_FILTERS,
} from "@/lib/build-finder/build-settings";
import {
  BUILD_SEARCH_STARTS,
  findBuild,
} from "@/lib/build-finder/build-search";
import { startFightScorer } from "@/lib/fight/fight-scorer";
import {
  loadFighterProfile,
  loadSetItems,
} from "@/lib/fight/load-fighter-profile";
import { loadSkillTree } from "@/lib/skills/skill-tree";

const LEAGUE_ROUNDS = 2;

const REFERENCE_ITEM_FILTERS = () => ({
  ...DEFAULT_ITEM_FILTERS,
  withoutEvents: true,
  withoutRetired: true,
});

const LEAGUE_FILE = new URL(
  "../src/lib/build-finder/reference-builds.json",
  import.meta.url,
);

const USAGE =
  "Usage: CATALOG_API_URL=<catalog url> bun scripts/reference-builds.ts [<level>...] [--workers <count>]";

const catalogUrl = Bun.env.CATALOG_API_URL;

if (!catalogUrl) throw new Error(USAGE);

configureApiClients({ catalog: { baseUrl: catalogUrl } });

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: Infinity, retry: 2 } },
});

const args = Bun.argv.slice(2);

const workersAt = args.indexOf("--workers");

const workers =
  workersAt === -1
    ? Math.max(1, availableParallelism() - 1)
    : Number(args[workersAt + 1]);

const training = new AbortController();

const scorer = startFightScorer(training.signal, () => {}, workers);

const { score, settle } = scorer;

const trainLevel = async (level: number) => {
  const bare = (profession: Profession): EquipmentSet => ({
    ...EMPTY_EQUIPMENT_SET,
    profession,
    level,
  });

  const symbols = (
    await queryClient.fetchQuery(
      getCatalogControllerGetItemsQueryOptions(socketItemsQuery),
    )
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
    const [opponent] = opponents;

    if (!opponent) return contender;

    const proposal = await findBuild(
      {
        set,
        opponent,
        names: { mine: "mine", opponent: "opponent" },
        levelAdvantage: DEFAULT_BUILD_SETTINGS.levelAdvantage,
        starter: DEFAULT_BUILD_SETTINGS.starter,
        pool,
        symbols,
        itemsById: await loadSetItems(queryClient, set),
        tree: await loadSkillTree(archetype.profession),
      },
      {
        ...DEFAULT_BUILD_SETTINGS,
        itemFilters: REFERENCE_ITEM_FILTERS,
        seed: round,
        starts: BUILD_SEARCH_STARTS,
        ...rosterScorer(opponents, { score, settle }),
        onProgress: () => {},
      },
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

  for (const { archetype, set } of league) {
    if (
      set.items.weapon === undefined ||
      (archetype.secondary !== null && set.items.secondary === undefined)
    ) {
      console.error(`${level} ${archetype.id}: left without its weapons`);
    }
  }

  return Object.fromEntries(
    league.map(({ archetype, set }) => [archetype.id, encodeEquipmentSet(set)]),
  );
};

const levels = args
  .filter(
    (_, index) =>
      workersAt === -1 || (index !== workersAt && index !== workersAt + 1),
  )
  .map(Number);

const queue = levels.length > 0 ? levels : [...REFERENCE_LEVELS];

if (!queue.every(isCharacterLevel) || !(workers >= 1)) throw new Error(USAGE);

let written = Promise.resolve();

const recorded = (level: number, builds: Record<string, string>) => {
  written = written.then(async () => {
    const known: Record<string, Record<string, string>> = await Bun.file(
      LEAGUE_FILE,
    ).json();

    await Bun.write(
      LEAGUE_FILE,
      `${JSON.stringify({ ...known, [level]: builds }, null, 2)}\n`,
    );

    console.error(`level ${level} written`);
  });

  return written;
};

try {
  await Promise.all(
    queue.map(async (level) => {
      const builds = await trainLevel(level);

      if (!training.signal.aborted) await recorded(level, builds);
    }),
  );
} finally {
  training.abort();
  await written;
}
