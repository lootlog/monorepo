import { Button } from "@lootlog/ui/components/button";
import { RouteErrorState } from "@/components/router/route-error-state";
import { RouteRetryButton } from "@/components/router/route-retry-button";
import { PublicBattleSkeleton } from "@/features/public-battle/public-battle-skeleton";
import { getReplayRetry } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-detail-log";
import { BattleDetailView } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-detail-view";
import {
  useGetPublicBattle,
  useGetPublicBattleRaw,
  useGetPublicBattleTimeline,
} from "@lootlog/client/battlelog";
import { getApiErrorStatus } from "@lootlog/client/transport";
import {
  getRouteErrorMessage,
  getRouteErrorStatus,
  normalizeRouteErrorStatus,
} from "@/lib/router/route-errors";
import { useNavigate, useParams } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

export const PublicBattle = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id: battleId } = useParams({ from: "/battles/$id" });

  const {
    data: battle,
    isLoading: isBattleLoading,
    error: battleError,
    refetch,
  } = useGetPublicBattle({ battleId });

  const rawBattleQuery = useGetPublicBattleRaw({ battleId });

  const { data: timeline, isPending: isTimelinePending } =
    useGetPublicBattleTimeline({ battleId });

  if (isBattleLoading) {
    return <PublicBattleSkeleton />;
  }

  if (battleError || !battle) {
    const status = normalizeRouteErrorStatus(getRouteErrorStatus(battleError));

    return (
      <div className="flex min-h-dvh bg-background">
        <RouteErrorState
          status={status}
          details={getRouteErrorMessage(battleError)}
          primaryAction={
            status === 404 ? undefined : (
              <RouteRetryButton
                onRetry={async () => {
                  await refetch();
                }}
              />
            )
          }
          secondaryAction={
            <Button
              variant="outline"
              onClick={() => void navigate({ to: "/@me" })}
            >
              {t("common.routeErrors.actions.goToDashboard")}
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-background [--page-sticky-top:0px] md:h-dvh md:min-h-0 md:overflow-hidden">
      <BattleDetailView
        battle={battle}
        battleId={battleId}
        isTimelinePending={isTimelinePending}
        isTimelineUnavailable={getApiErrorStatus(rawBattleQuery.error) === 404}
        rawBattle={rawBattleQuery.data?.rawData}
        replayPending={rawBattleQuery.isPending}
        replayRetry={getReplayRetry(rawBattleQuery)}
        timeline={timeline}
      />
    </div>
  );
};
