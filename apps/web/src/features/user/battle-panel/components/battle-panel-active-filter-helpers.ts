import { getPeriodOptionLabel } from "@/components/filters/period-option-label";
import type { TOptions } from "i18next";
import type { Period } from "@lootlog/schema/http-scalars";
import type { BattleFilters } from "@/features/user/battle-panel/battle-panel-battles-list/utils/battle-filter-handlers";
import {
  BATTLE_PANEL_DEFAULT_MAX_LEVEL,
  BATTLE_PANEL_DEFAULT_MIN_LEVEL,
  isLevelRangeActive,
  normalizeBattlePanelLevelRange,
} from "./battle-panel-filter-state";

export type BattlePanelActiveFilterChipId =
  | "search"
  | "world"
  | "result"
  | "character"
  | "type"
  | "ph"
  | "matchmaking"
  | "level"
  | "period";

export type BattlePanelActiveFilterLabel = {
  id: BattlePanelActiveFilterChipId;
  label: string;
};

type Translate = (key: string, options?: TOptions) => string;

type BattleListChipLabelInput = {
  filters: BattleFilters;
  formatWorld: (world: string) => string;
  selectedWarriorsCount: number;
  translate: Translate;
};

type SharedFilterState = {
  matchmaking?: boolean;
  maxLevel?: number;
  minLevel?: number;
  ph?: boolean;
};

type PlayerVsPlayerFilterState = SharedFilterState & {
  period: Period;
};

type HeadToHeadFilterState = PlayerVsPlayerFilterState & {
  characterId?: string;
  search?: string;
};

type HeadToHeadChipLabelInput = Omit<HeadToHeadFilterState, "characterId"> & {
  selectedWarriorsCount: number;
  translate: Translate;
};

type PlayerVsPlayerChipLabelInput = PlayerVsPlayerFilterState & {
  translate: Translate;
};

const getSelectionCount = (selection: readonly unknown[] | undefined) =>
  selection?.length ?? 0;

export const getResetBattleListFilters = (): BattleFilters => ({
  minLevel: BATTLE_PANEL_DEFAULT_MIN_LEVEL,
  maxLevel: BATTLE_PANEL_DEFAULT_MAX_LEVEL,
});

export const getResetHeadToHeadFilters = (): Pick<
  HeadToHeadFilterState,
  "matchmaking" | "maxLevel" | "minLevel" | "period" | "ph" | "search"
> => ({
  period: "30d",
  minLevel: BATTLE_PANEL_DEFAULT_MIN_LEVEL,
  maxLevel: BATTLE_PANEL_DEFAULT_MAX_LEVEL,
  ph: undefined,
  matchmaking: undefined,
  search: undefined,
});

export const getResetPlayerVsPlayerFilters = (): PlayerVsPlayerFilterState => ({
  period: "30d",
  minLevel: BATTLE_PANEL_DEFAULT_MIN_LEVEL,
  maxLevel: BATTLE_PANEL_DEFAULT_MAX_LEVEL,
  ph: undefined,
  matchmaking: undefined,
});

const removeSharedFilter = <Filters extends SharedFilterState>(
  filters: Filters,
  chipId: BattlePanelActiveFilterChipId,
): Filters => {
  if (chipId === "ph") {
    return { ...filters, ph: undefined };
  }

  if (chipId === "matchmaking") {
    return { ...filters, matchmaking: undefined };
  }

  if (chipId === "level") {
    return {
      ...filters,
      minLevel: BATTLE_PANEL_DEFAULT_MIN_LEVEL,
      maxLevel: BATTLE_PANEL_DEFAULT_MAX_LEVEL,
    };
  }

  return filters;
};

export const removeBattleListFilter = (
  filters: BattleFilters,
  chipId: BattlePanelActiveFilterChipId,
): BattleFilters => {
  if (chipId === "search") {
    return { ...filters, search: undefined };
  }

  if (chipId === "world") {
    return { ...filters, world: undefined };
  }

  if (chipId === "result") {
    return { ...filters, result: undefined };
  }

  if (chipId === "character") {
    return { ...filters, characterId: undefined };
  }

  if (chipId === "type") {
    return { ...filters, type: undefined };
  }

  return removeSharedFilter(filters, chipId);
};

export const removeHeadToHeadFilter = (
  filters: HeadToHeadFilterState,
  chipId: BattlePanelActiveFilterChipId,
): HeadToHeadFilterState => {
  if (chipId === "search") {
    return { ...filters, search: undefined };
  }

  return { ...filters, ...removePlayerVsPlayerFilter(filters, chipId) };
};

export const removePlayerVsPlayerFilter = (
  filters: PlayerVsPlayerFilterState,
  chipId: BattlePanelActiveFilterChipId,
): PlayerVsPlayerFilterState => {
  if (chipId === "period") {
    return { ...filters, period: "30d" };
  }

  return removeSharedFilter(filters, chipId);
};

const buildSharedFilterLabels = (
  { matchmaking, maxLevel, minLevel, ph }: SharedFilterState,
  translate: Translate,
): BattlePanelActiveFilterLabel[] => {
  const chips: BattlePanelActiveFilterLabel[] = [];

  if (ph) {
    chips.push({
      id: "ph",
      label: translate("battlePanel.filters.chips.honorPoints"),
    });
  }

  if (matchmaking) {
    chips.push({
      id: "matchmaking",
      label: translate("battlePanel.filters.chips.matchmaking"),
    });
  }

  if (isLevelRangeActive({ minLevel, maxLevel })) {
    const normalizedRange = normalizeBattlePanelLevelRange({
      minLevel,
      maxLevel,
    });

    chips.push({
      id: "level",
      label: translate("battlePanel.filters.chips.levelRange", {
        min: normalizedRange.minLevel,
        max: normalizedRange.maxLevel,
      }),
    });
  }

  return chips;
};

export const buildBattleListFilterLabels = ({
  filters,
  formatWorld,
  selectedWarriorsCount,
  translate,
}: BattleListChipLabelInput): BattlePanelActiveFilterLabel[] => {
  const chips: BattlePanelActiveFilterLabel[] = [];

  if (filters.search) {
    chips.push({
      id: "search",
      label: translate("battlePanel.filters.chips.search", {
        count: selectedWarriorsCount,
      }),
    });
  }

  if (filters.world) {
    chips.push({
      id: "world",
      label: translate("battlePanel.filters.chips.world", {
        value: formatWorld(filters.world),
      }),
    });
  }

  if (filters.result?.length) {
    chips.push({
      id: "result",
      label: translate("battlePanel.filters.chips.result", {
        value: filters.result
          .map((value) => translate(`battlePanel.filters.results.${value}`))
          .join(", "),
      }),
    });
  }

  if (getSelectionCount(filters.characterId) > 0) {
    chips.push({
      id: "character",
      label: translate("battlePanel.filters.chips.character", {
        count: getSelectionCount(filters.characterId),
      }),
    });
  }

  if (filters.type?.length) {
    chips.push({
      id: "type",
      label: translate("battlePanel.filters.chips.type", {
        value: filters.type
          .map((value) => translate(`battlePanel.filters.types.${value}`))
          .join(", "),
      }),
    });
  }

  return [...chips, ...buildSharedFilterLabels(filters, translate)];
};

export const buildHeadToHeadFilterLabels = ({
  matchmaking,
  maxLevel,
  minLevel,
  period,
  ph,
  search,
  selectedWarriorsCount,
  translate,
}: HeadToHeadChipLabelInput): BattlePanelActiveFilterLabel[] => {
  const chips: BattlePanelActiveFilterLabel[] = [];

  if (search) {
    chips.push({
      id: "search",
      label: translate("battlePanel.filters.chips.search", {
        count: selectedWarriorsCount,
      }),
    });
  }

  chips.push(
    ...buildPlayerVsPlayerFilterLabels({
      matchmaking,
      maxLevel,
      minLevel,
      period,
      ph,
      translate,
    }),
  );

  return chips;
};

export const buildPlayerVsPlayerFilterLabels = ({
  matchmaking,
  maxLevel,
  minLevel,
  period,
  ph,
  translate,
}: PlayerVsPlayerChipLabelInput): BattlePanelActiveFilterLabel[] => {
  const chips: BattlePanelActiveFilterLabel[] = [];

  if (period !== "30d") {
    chips.push({
      id: "period",
      label: translate("battlePanel.filters.chips.period", {
        value: getPeriodOptionLabel(translate, period),
      }),
    });
  }

  return [
    ...chips,
    ...buildSharedFilterLabels(
      { matchmaking, maxLevel, minLevel, ph },
      translate,
    ),
  ];
};
