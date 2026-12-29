import { upperFirst } from "es-toolkit";
import type { LootSearchHit } from "./loot-search-hit-content";
import {
  getPlayerRowValue,
  type GuildSearchScope,
} from "./loot-search-presentation";
import type { useLootSearchCommand } from "./use-loot-search-command";

type LootSearchCommandState = ReturnType<typeof useLootSearchCommand>;

export type LootSearchSuggestion = {
  value: string;
  hit: LootSearchHit;
  select: () => void;
};

type LootSearchSuggestionGroup = {
  label: string;
  suggestions: LootSearchSuggestion[];
};

type LootSearchResultGroup = LootSearchSuggestionGroup & {
  scope: Exclude<GuildSearchScope, "all">;
};

export type LootSearchResultsState = Pick<
  LootSearchCommandState,
  | "npcResults"
  | "t"
  | "handleSelectNpc"
  | "itemResults"
  | "handleSelectItem"
  | "playerResults"
  | "handleSelectPlayer"
  | "world"
>;

export const getLootSearchResultGroups = ({
  npcResults,
  t,
  handleSelectNpc,
  itemResults,
  handleSelectItem,
  playerResults,
  handleSelectPlayer,
  world,
}: LootSearchResultsState): LootSearchResultGroup[] => [
  {
    scope: "npcs",
    label: t("loots.searchCommand.npcs"),
    suggestions: npcResults.map((npc) => ({
      value: `npc-${npc.name}`,
      hit: { kind: "npc", npc },
      select: () => handleSelectNpc(npc),
    })),
  },
  {
    scope: "items",
    label: t("loots.searchCommand.items"),
    suggestions: itemResults.map((item) => ({
      value: `item-${item.name}`,
      hit: { kind: "item", item },
      select: () => handleSelectItem(item),
    })),
  },
  {
    scope: "players",
    label: world
      ? t("loots.searchCommand.playersOnWorld", { world: upperFirst(world) })
      : t("loots.searchCommand.players"),
    suggestions: playerResults.map((player) => ({
      value: getPlayerRowValue(player),
      hit: { kind: "player", player, world },
      select: () => handleSelectPlayer(player),
    })),
  },
];

export const getLootSearchSuggestionGroups = (
  command: LootSearchCommandState,
): LootSearchSuggestionGroup[] => {
  const { t, hidItem, trimmedSearch } = command;

  const groups: LootSearchSuggestionGroup[] = [
    {
      label: t("loots.searchCommand.itemById"),
      suggestions:
        command.isHid && hidItem
          ? [
              {
                value: `hid-${hidItem.hid}`,
                hit: { kind: "hid", item: hidItem, term: trimmedSearch },
                select: () => command.handleSelectItemByHid(hidItem.hid),
              },
            ]
          : [],
    },
    ...(command.showSearchResults ? getLootSearchResultGroups(command) : []),
  ];

  return groups.filter((group) => group.suggestions.length > 0);
};

export const getLootSearchStatusKey = (command: LootSearchCommandState) => {
  const statuses: [boolean, string][] = [
    [command.showKeepTyping, "loots.searchCommand.keepTyping"],
    [
      command.isHidInput && !command.isHid,
      "loots.searchCommand.hidInvalidTitle",
    ],
    [
      command.isHid && command.isHidLoading,
      "loots.searchCommand.hidLoadingTitle",
    ],
    [command.isHid && command.isHidError, "loots.searchCommand.hidErrorTitle"],
    [command.showHidNotFound, "loots.searchCommand.hidNotFoundTitle"],
    [command.showSearchLoading, "loots.searchCommand.loading"],
    [command.showSearchError, "common.searchUnavailable"],
    [command.showNoResults, "loots.searchCommand.noResults"],
  ];

  return statuses.find(([applies]) => applies)?.[1];
};
