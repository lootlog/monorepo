import { getReplayRetry } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-detail-log";
import { BattleDetailView } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-detail-view";
import { BattlePanelSingleBattleActions } from "@/features/user/battle-panel/battle-panel-single-battle/components/battle-panel-single-battle-actions";
import { getRecentOpponentBattleContext } from "@/features/user/battle-panel/battle-panel-single-battle/components/recent-opponent-battle-context";
import { RecentOpponentBattlesSection } from "@/features/user/battle-panel/battle-panel-single-battle/components/recent-opponent-battles-section";
import {
  useGetBattle,
  useGetBattleRawData,
  useGetBattleTimeline,
} from "@lootlog/client/battlelog";
import { getApiErrorStatus } from "@lootlog/client/transport";
import { useParams } from "@tanstack/react-router";

export const BattlePanelSingleBattle = () => {
  const { battleId } = useParams({
    from: "/_authenticated/@me/battle-panel/battles_/$battleId",
  });

  const { data: battle } = useGetBattle({ battleId });

  const rawBattleQuery = useGetBattleRawData({ battleId });

  const { data: timeline, isPending: isTimelinePending } = useGetBattleTimeline(
    { battleId },
  );

  const shouldShowRecentOpponentBattles =
    getRecentOpponentBattleContext(battle) !== null;

  return (
    <BattleDetailView
      actions={
        battle ? <BattlePanelSingleBattleActions battle={battle} /> : undefined
      }
      battle={battle}
      battleId={battleId}
      isTimelinePending={isTimelinePending}
      isTimelineUnavailable={getApiErrorStatus(rawBattleQuery.error) === 404}
      rawBattle={rawBattleQuery.data?.rawData}
      replayPending={rawBattleQuery.isPending}
      replayRetry={getReplayRetry(rawBattleQuery)}
      showVisibility
      sideContent={
        shouldShowRecentOpponentBattles ? (
          <RecentOpponentBattlesSection battle={battle} />
        ) : undefined
      }
      timeline={timeline}
    />
  );
};
