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
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import { socketItemsQuery } from "@/hooks/use-socket-items";
import { BUILD_SLOTS, loadBuildPool } from "@/lib/build-finder/build-pool";
import { rosterScorer } from "@/lib/build-finder/build-roster";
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

const level = Number(Bun.argv[2]);

const catalogUrl = Bun.env.CATALOG_API_URL;

if (!isCharacterLevel(level) || !catalogUrl) {
  throw new Error(
    "Usage: CATALOG_API_URL=<catalog url> bun scripts/reference-builds.ts <level>",
  );
}

configureApiClients({ catalog: { baseUrl: catalogUrl } });

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: Infinity, retry: 2 } },
});

const settle: FightSettler = (fighters) =>
  Promise.resolve(learnsAi(fighters) ? withSettledAi(fighters) : fighters);

const score: FightScorer = async (unsettled, runs, seed) => {
  const fighters = await settle(unsettled);

  return fighters && fightScore([countFights(fighters, seed, 0, runs)], runs);
};

const bare = (profession: Profession): EquipmentSet => ({
  ...EMPTY_EQUIPMENT_SET,
  profession,
  level,
});

const profilesOf = async (sets: readonly EquipmentSet[]) => {
  const profiles = await Promise.all(
    sets.map((set) => loadFighterProfile(queryClient, set)),
  );

  return profiles.filter((profile) => profile !== null);
};

const improved = async (
  set: EquipmentSet,
  rivals: readonly EquipmentSet[],
  seed: number,
) => {
  const opponents = await profilesOf(rivals);
  const [opponent] = opponents;
  const { profession } = set;

  if (!opponent || !profession) return set;

  const proposal = await findBuild(
    {
      set,
      opponent,
      names: { mine: "mine", opponent: "opponent" },
      levelAdvantage: DEFAULT_BUILD_SETTINGS.levelAdvantage,
      starter: DEFAULT_BUILD_SETTINGS.starter,
      pool: await loadBuildPool(
        queryClient,
        set,
        BUILD_SLOTS,
        REFERENCE_ITEM_FILTERS,
      ),
      symbols: (
        await queryClient.fetchQuery(
          getCatalogControllerGetItemsQueryOptions(socketItemsQuery),
        )
      ).hits,
      itemsById: await loadSetItems(queryClient, set),
      tree: await loadSkillTree(profession),
    },
    {
      ...DEFAULT_BUILD_SETTINGS,
      itemFilters: REFERENCE_ITEM_FILTERS,
      seed,
      starts: BUILD_SEARCH_STARTS,
      ...rosterScorer(opponents, { score, settle }),
      onProgress: () => {},
    },
  );

  console.error(
    `${level}${profession} round ${seed}: ${proposal?.current.winRate} -> ${proposal?.proposed.winRate}`,
  );

  const kept = proposal?.improves ? proposal.set : set;

  console.error(encodeEquipmentSet(kept));

  return kept;
};

const league: EquipmentSet[] = [];

for (const profession of PROFESSION_SHORTNAMES) {
  league.push(await improved(bare(profession), [bare(profession)], 0));
}

for (let round = 1; round <= LEAGUE_ROUNDS; round += 1) {
  for (const [index, set] of league.entries()) {
    league[index] = await improved(set, league, round);
  }
}

const known: Record<string, Record<string, string>> = await Bun.file(
  LEAGUE_FILE,
).json();

const leagues = {
  ...known,
  [level]: Object.fromEntries(
    league.map((set) => [set.profession, encodeEquipmentSet(set)]),
  ),
};

await Bun.write(LEAGUE_FILE, `${JSON.stringify(leagues, null, 2)}\n`);
