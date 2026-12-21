import { type EquipmentSet, unequipSlot } from "@lootlog/domain/equipment-set";
import {
  PROFESSION_SHORTNAMES,
  type ProfessionShortname,
} from "@lootlog/domain/profession";
import { MAX_UPGRADE_LEVEL } from "@lootlog/domain/item-upgrade";
import {
  DEFAULT_FIGHT_STARTER,
  type FightStarter,
} from "@/lib/fight/fight-run";
import type {
  BuildItemFilters,
  BuildItemRules,
  BuildSlotId,
  ExcludedItem,
} from "./build-pool";
import type { BuildSearchOptions } from "./build-search";

export const setForBuildFight = (
  set: EquipmentSet,
  settings: Pick<BuildSearchOptions, "withoutBlessings">,
) => (settings.withoutBlessings ? unequipSlot(set, "blessing") : set);

export const BUILD_RUN_OPTIONS = [100, 200, 500, 1000] as const;

const DEFAULT_BUILD_RUNS = 200;

export type OpponentCounts = Partial<Record<ProfessionShortname, number>>;

export const hasOpponentCounts = (counts: OpponentCounts = {}) =>
  PROFESSION_SHORTNAMES.some((profession) => (counts[profession] ?? 0) > 0);

export const opponentWeight = (
  profession: ProfessionShortname,
  counts?: OpponentCounts,
) => (hasOpponentCounts(counts) ? (counts?.[profession] ?? 0) : 1);

export type BuildSettings = BuildSearchOptions & {
  readonly quickSearch?: boolean;
  readonly startFromScratch?: boolean;
  readonly opponentCounts?: OpponentCounts;
  readonly items: BuildItemRules;
  readonly levelAdvantage: boolean;
  readonly starter: FightStarter;
};

export const tunesItems = (
  options: Pick<BuildSearchOptions, "equipment" | "bonuses" | "symbols">,
) => options.equipment || options.bonuses || options.symbols;

export const DEFAULT_ITEM_FILTERS: BuildItemFilters = {
  excludedItems: [],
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
  ai: false,
  items: { all: DEFAULT_ITEM_FILTERS, slots: {} },
  upgrade: MAX_UPGRADE_LEVEL,
  lockedSlots: [],
  maxItemChanges: null,
  withoutBlessings: false,
  runs: DEFAULT_BUILD_RUNS,
  levelAdvantage: true,
  starter: DEFAULT_FIGHT_STARTER,
};

type StoredBuildSettings = Partial<Omit<BuildSettings, "items">> & {
  readonly items?: {
    readonly all?: Partial<BuildItemFilters>;
    readonly slots?: BuildItemRules["slots"];
  };
};

export const completeBuildSettings = (
  stored: StoredBuildSettings,
): BuildSettings => ({
  ...DEFAULT_BUILD_SETTINGS,
  ...stored,
  items: {
    all: { ...DEFAULT_ITEM_FILTERS, ...stored.items?.all },
    slots: stored.items?.slots ?? {},
  },
});

export const withSlotsLocked = (
  settings: BuildSettings,
  lockedSlots: readonly BuildSlotId[],
): BuildSettings => ({ ...settings, lockedSlots });

export const withItemExcluded = (
  settings: BuildSettings,
  item: ExcludedItem,
): BuildSettings => {
  const { all } = settings.items;

  return {
    ...settings,
    items: {
      ...settings.items,
      all: {
        ...all,
        excludedItems: [
          ...all.excludedItems.filter((excluded) => excluded.id !== item.id),
          item,
        ],
      },
    },
  };
};

export const withSlotLockToggled = (
  settings: BuildSettings,
  slotId: BuildSlotId,
): BuildSettings => ({
  ...settings,
  lockedSlots: settings.lockedSlots.includes(slotId)
    ? settings.lockedSlots.filter((locked) => locked !== slotId)
    : [...settings.lockedSlots, slotId],
});
