import { GuildSwitcher } from "@/components/guild-switcher";
import { WorldSelector } from "@/components/world-selector";
import { OnlinePlayersListContent } from "@/features/online-players/components/online-players-list-content";
import { useOnlinePlayersFilters } from "@/features/online-players/hooks/use-online-players-filters";
import { OnlinePlayersFilters } from "@/features/online-players/components/online-players-filters";
import { usePlayersPresence } from "@/features/online-players/hooks/use-players-presence";
import { useOnlinePlayersScope } from "@/features/online-players/hooks/use-online-players-scope";
import type { OnlinePlayersViewMode } from "@/features/online-players/online-players.types";
import { useGuildMembersSummary } from "@/hooks/api/guild-members-summary-query";
import { useMemberInvalidation } from "@/hooks/api/use-member-invalidation";
import { mapGuildMembersByUserId } from "@/lib/api/generated-helpers";
import type { FC, ReactNode } from "react";
import { useGameStore } from "@/store/game.store";
import { useTranslation } from "@/i18n/translation";
import { AsyncContent } from "@/components/async-content";
import { ConnectionStatusStrip } from "@/components/connection-status-strip";
import { toolbarStripClassName } from "@/components/ui/toolbar-strip";
import { useLootlogGuilds } from "@/hooks/use-lootlog-guilds";
import { EmptyState } from "@/components/empty-state";
import { NoLootlogEmptyState } from "@/components/no-lootlog-empty-state";
import { getCharacterFilterScopeKey } from "@/lib/character-filter-scope";

type OnlinePlayersListProps = {
  viewMode: OnlinePlayersViewMode;
  filtersVisible: boolean;
};

type InitialLoadInput = {
  disconnected: boolean;
  error: unknown;
  guildId: string | undefined;
  guildsQuery: { error: unknown; isLoading: boolean };
  hasLoaded: boolean;
  hasNoGuilds: boolean;
  initialLoading: boolean;
};

type InitialLoad = {
  error: unknown;
  errorLabelKey: "states.loadError" | "states.disconnected";
  loading: boolean;
};

const GATEWAY_OFFLINE = new Error("Realtime gateway is not connected");

const resolveInitialLoad = ({
  disconnected,
  error,
  guildId,
  guildsQuery,
  hasLoaded,
  hasNoGuilds,
  initialLoading,
}: InitialLoadInput): InitialLoad => {
  if (hasLoaded || hasNoGuilds) {
    return { error: null, errorLabelKey: "states.loadError", loading: false };
  }

  if (disconnected) {
    return {
      error: GATEWAY_OFFLINE,
      errorLabelKey: "states.disconnected",
      loading: false,
    };
  }

  if (guildId) {
    return {
      error,
      errorLabelKey: "states.loadError",
      loading: initialLoading,
    };
  }

  return {
    error: error ?? guildsQuery.error,
    errorLabelKey: "states.loadError",
    loading: initialLoading || guildsQuery.isLoading,
  };
};

export const OnlinePlayersList: FC<OnlinePlayersListProps> = ({
  viewMode,
  filtersVisible,
}) => {
  const { t } = useTranslation("onlinePlayers");

  const { allowWorldSelection, guildId, viewedWorld } = useOnlinePlayersScope();

  const filterScope = useGameStore((state) =>
    getCharacterFilterScopeKey(state.game, viewedWorld),
  );

  const {
    accessState,
    disconnected,
    error,
    hasLoaded,
    initialLoading,
    onlinePlayers,
    refreshing,
    retry,
  } = usePlayersPresence(guildId, viewedWorld);

  const { guildsQuery, hasNoGuilds } = useLootlogGuilds();

  const initialLoad = resolveInitialLoad({
    disconnected,
    error,
    guildId,
    guildsQuery,
    hasLoaded,
    hasNoGuilds,
    initialLoading,
  });

  const retryAll = () => {
    retry();
    void guildsQuery.refetch();
  };

  const { data: guildMembers } = useGuildMembersSummary(
    { guildId: guildId ?? "" },
    {
      query: {
        enabled: !!guildId && guildId !== "all",
        select: mapGuildMembersByUserId,
      },
    },
  );

  const {
    searchQuery,
    setSearchQuery,
    filters,
    areFiltersActive,
    setLevelRange,
    setProfession,
    resetFilters,
  } = useOnlinePlayersFilters(guildId, filterScope);

  const missingMemberIds = guildMembers
    ? Object.keys(onlinePlayers).filter((discordId) => !guildMembers[discordId])
    : [];

  useMemberInvalidation(guildId, missingMemberIds);

  let listContent: ReactNode;

  if (hasNoGuilds) {
    listContent = <NoLootlogEmptyState />;
  } else if (accessState === "forbidden") {
    listContent = (
      <EmptyState
        description={t("emptyState.noAccessDescription")}
        title={t("emptyState.noAccessTitle")}
      />
    );
  } else {
    listContent = (
      <OnlinePlayersListContent
        viewMode={viewMode}
        onlinePlayers={onlinePlayers}
        guildMembers={guildMembers}
        searchQuery={searchQuery}
        filters={filters}
        areFiltersActive={areFiltersActive}
        onResetFilters={resetFilters}
      />
    );
  }

  return (
    <div className="ll:relative ll:h-full ll:w-full">
      <div className="ll:flex ll:flex-col ll:h-full ll:overflow-hidden ll:pt-1">
        {filtersVisible && (
          <>
            <div className={toolbarStripClassName}>
              <GuildSwitcher />
            </div>
            {allowWorldSelection && (
              <WorldSelector className="ll:-mt-px" variant="strip" />
            )}

            <OnlinePlayersFilters
              searchQuery={searchQuery}
              filters={filters}
              onSearchChange={setSearchQuery}
              onLevelRangeChange={setLevelRange}
              onProfessionChange={setProfession}
            />
          </>
        )}
        <ConnectionStatusStrip
          error={hasLoaded && Boolean(error)}
          errorLabel={t("states.refreshError")}
          hasData={hasLoaded}
          refreshing={refreshing}
          refreshingLabel={t("states.refreshing")}
          onRetry={retry}
        />
        <div className="ll:flex ll:min-h-0 ll:flex-1 ll:w-full">
          <AsyncContent
            error={initialLoad.error}
            errorLabel={t(initialLoad.errorLabelKey)}
            isLoading={initialLoad.loading}
            loadingLabel={t("states.loading")}
            onRetry={retryAll}
            retryLabel={t("actions.retry", { ns: "common" })}
          >
            {listContent}
          </AsyncContent>
        </div>
      </div>
    </div>
  );
};
