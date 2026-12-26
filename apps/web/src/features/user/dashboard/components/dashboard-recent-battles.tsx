import { EmptyState } from "@lootlog/ui/components/empty-state";
import { useBattleTableActions } from "@/features/user/battle-panel/battle-panel-battles-list/hooks/use-battle-table-actions";
import { BattleTableDeleteDialogs } from "@/features/user/battle-panel/battle-panel-battles-list/components/battle-table-delete-dialogs";
import { DashboardRecentBattleActions } from "./dashboard-recent-battle-actions";
import { useGetDashboardBattles } from "@lootlog/client/battlelog";
import { Link } from "@tanstack/react-router";
import { Swords } from "lucide-react";
import { BandSection } from "@lootlog/ui/components/band-section";
import { DashboardRecentBattlesSkeleton } from "./dashboard-recent-battles-skeleton";
import { useTranslation } from "react-i18next";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { StatisticsQueryState } from "@/components/common/statistics-query-state";
import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";
import { DashboardRecentBattle } from "./dashboard-recent-battle";
import { DASHBOARD_RECENT_BATTLES_PARAMS } from "./dashboard-recent-battles-params";

import { useLiveBattleResult } from "./use-live-battle-result";

export function DashboardRecentBattles() {
  const { t } = useTranslation();

  const actions = useBattleTableActions({
    selectedBattles: [],
    clearSelection: () => {},
    removeBattleFromSelection: () => {},
  });

  const now = useMinuteTimestamp();

  const query = useGetDashboardBattles(DASHBOARD_RECENT_BATTLES_PARAMS, {
    query: { staleTime: 60_000 },
  });

  const arrival = useLiveBattleResult(query);

  return (
    <BandSection
      id="dashboard-recent-battles"
      title={t("statistics.recentBattles.title")}
      tiled
      trailing={
        <ChevronLink render=<Link to="/@me/battle-panel" />>
          {t("statistics.recentBattles.showAll")}
        </ChevronLink>
      }
    >
      <StatisticsQueryState
        query={query}
        compact
        loading={
          <div role="status" aria-label={t("common.loading")}>
            <DashboardRecentBattlesSkeleton />
          </div>
        }
      >
        {query.data?.battles.length === 0 ? (
          <EmptyState
            scene="battle"
            icon={Swords}
            title={t("statistics.recentBattles.empty")}
            compact
          />
        ) : (
          <ul>
            {query.data?.battles.map((battle) => (
              <DashboardRecentBattle
                key={battle.id}
                arriving={battle.id === arrival}
                battle={battle}
                now={now}
                actions=<DashboardRecentBattleActions
                  battle={battle}
                  actions={actions}
                />
              />
            ))}
          </ul>
        )}
      </StatisticsQueryState>
      <BattleTableDeleteDialogs
        isBulkDeleteDialogOpen={false}
        isBusy={actions.isRowActionBusy}
        isDeletePending={actions.isDeletePending}
        onBulkDelete={actions.handleBulkDelete}
        onBulkDeleteOpenChange={actions.setIsBulkDeleteDialogOpen}
        onSingleDelete={actions.handleSingleDelete}
        onSingleDeleteOpenChange={(open) => {
          if (!open) actions.setSingleDeleteBattle(null);
        }}
        selectedCount={0}
        singleDeleteBattle={actions.singleDeleteBattle}
      />
    </BandSection>
  );
}
