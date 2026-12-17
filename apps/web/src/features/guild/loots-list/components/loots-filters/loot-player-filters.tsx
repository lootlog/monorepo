import { Users } from "lucide-react";
import { PlayerSearchTile } from "@/components/tiles/player-search-tile";
import {
  SearchCombobox,
  type SearchComboboxOption,
} from "@/components/filters/search-combobox";
import { getShortnameByProf } from "@lootlog/domain/profession";
import { LootLevelRangeFilter } from "./loot-level-range-filter";
import type { useLootFilterFields } from "./use-loot-filter-fields";

type Props = Pick<
  ReturnType<typeof useLootFilterFields>,
  | "t"
  | "filters"
  | "updateFilters"
  | "playerHits"
  | "playersSearchValue"
  | "setPlayersSearchValue"
  | "isPlayersSearching"
  | "playersSearchError"
  | "levelRanges"
>;

export const LootPlayerFilters = ({
  t,
  filters,
  updateFilters,
  playerHits,
  playersSearchValue,
  setPlayersSearchValue,
  isPlayersSearching,
  playersSearchError,
  levelRanges,
}: Props) => {
  const playerOptions: SearchComboboxOption[] = playerHits.map((player) => {
    const professionShortname = getShortnameByProf(player.prof);

    return {
      value: player.name,
      label: player.name,
      description: professionShortname
        ? t(`professions.${professionShortname}`)
        : undefined,
      meta:
        player.lvl > 0
          ? t("loots.searchCommand.level", { level: player.lvl })
          : undefined,
      icon: (
        <PlayerSearchTile
          icon={player.icon}
          name={player.name}
          className="mr-0 h-9 w-6 bg-[length:24px_36px]"
        />
      ),
    };
  });

  return (
    <>
      <SearchCombobox
        promptIcon={Users}
        options={playerOptions}
        selected={filters.players}
        onSelectedChange={(values) => updateFilters({ players: values })}
        searchValue={playersSearchValue}
        onSearchChange={setPlayersSearchValue}
        placeholder={t("loots.filtersPanel.playerSection.playersPlaceholder")}
        searchPlaceholder={t(
          "loots.filtersPanel.playerSection.playersSearchPlaceholder",
        )}
        loading={isPlayersSearching}
        errorMessage={
          playersSearchError ? t("common.searchUnavailable") : undefined
        }
      />

      <LootLevelRangeFilter
        min={levelRanges.player.min}
        max={levelRanges.player.max}
        onChange={({ min, max }) =>
          updateFilters({
            ...(min !== undefined && { playerLevelMin: min }),
            ...(max !== undefined && { playerLevelMax: max }),
          })
        }
      />
    </>
  );
};
