import type { FC } from "react";
import { getFixedT } from "@/i18n/translation";
import { EmptyState } from "@/components/empty-state";
import { SharedCharacterTileTooltip } from "@/components/shared-character-tile-tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";
import { OnlinePlayersAccountList } from "@/features/online-players/components/online-players-account-list";
import { OnlinePlayersListEntry } from "@/features/online-players/components/online-players-list-entry";
import type { usePlayersPresence } from "@/features/online-players/hooks/use-players-presence";
import {
  type DEFAULT_ONLINE_PLAYERS_FILTERS,
  getFilteredAccountEntries,
  getFilteredMemberEntries,
} from "@/features/online-players/online-players-list.helpers";
import type { OnlinePlayersViewMode } from "@/features/online-players/online-players.types";
import type { mapGuildMembersByUserId } from "@/lib/api/generated-helpers";

const t = getFixedT("onlinePlayers");

type OnlinePlayersListContentProps = {
  viewMode: OnlinePlayersViewMode;
  onlinePlayers: ReturnType<typeof usePlayersPresence>["onlinePlayers"];
  guildMembers: ReturnType<typeof mapGuildMembersByUserId> | undefined;
  searchQuery: string;
  filters: typeof DEFAULT_ONLINE_PLAYERS_FILTERS;
  areFiltersActive: boolean;
  onResetFilters: () => void;
};

export const OnlinePlayersListContent: FC<OnlinePlayersListContentProps> = ({
  viewMode,
  onlinePlayers,
  guildMembers,
  searchQuery,
  filters,
  areFiltersActive,
  onResetFilters,
}) => {
  const memberEntries =
    viewMode === "members"
      ? getFilteredMemberEntries(
          onlinePlayers,
          guildMembers,
          searchQuery,
          filters,
        )
      : [];

  const accountEntries =
    viewMode === "accounts"
      ? getFilteredAccountEntries(
          onlinePlayers,
          guildMembers,
          searchQuery,
          filters,
        )
      : [];

  if (memberEntries.length > 0) {
    return (
      <ScrollArea className="ll:h-full ll:w-full">
        <SharedCharacterTileTooltip>
          {memberEntries.map(([discordId, presences]) => (
            <OnlinePlayersListEntry
              key={discordId}
              presences={presences}
              guildMember={guildMembers?.[discordId]}
            />
          ))}
        </SharedCharacterTileTooltip>
      </ScrollArea>
    );
  }

  if (accountEntries.length > 0) {
    return (
      <OnlinePlayersAccountList
        entries={accountEntries}
        guildMembers={guildMembers}
      />
    );
  }

  if (areFiltersActive) {
    return (
      <EmptyState
        action={{
          label: t("emptyState.clearFilters"),
          onClick: onResetFilters,
        }}
        title={t("emptyState.notFoundTitle")}
      />
    );
  }

  return (
    <EmptyState
      description={t("emptyState.noPlayersDescription")}
      title={t("emptyState.noPlayersTitle")}
    />
  );
};
