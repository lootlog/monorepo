import { StatsTile } from "@lootlog/ui/components/stats-tile";
import { StatsTileGrid } from "@lootlog/ui/components/stats-tile-grid";
import { StatsTileNumber } from "@lootlog/ui/components/stats-tile-number";
import { formatPoints } from "../../utils/format-points";
import { useTranslation } from "react-i18next";
import { Clock, Moon, Sparkles, Swords } from "lucide-react";
import {
  type MemberStatsSummary,
  formatPercentage,
} from "./member-kills-view-model";
import { formatDuration } from "@/utils/date/format-duration";
import { MemberShareDetail } from "./member-share-detail";

type MemberSummaryStripProps = {
  contextStats: MemberStatsSummary;
  eventKillCount?: number;
};

export const MemberSummaryStrip = ({
  contextStats,
  eventKillCount,
}: MemberSummaryStripProps) => {
  const { t } = useTranslation();

  const participationShare =
    eventKillCount && eventKillCount > 0
      ? Math.round((contextStats.totalKills / eventKillCount) * 100)
      : null;

  const activeShare =
    contextStats.totalKills > 0 ? 100 - contextStats.avgAfkPercentage : null;

  return (
    <StatsTileGrid layout="summary">
      <StatsTile
        icon={Swords}
        label={t("events.kills.kpiKills")}
        value={<StatsTileNumber value={contextStats.totalKills} />}
        detail={
          participationShare !== null ? (
            <MemberShareDetail
              share={participationShare}
              label={t("events.kills.kpiShareOfEventKills", {
                percentage: participationShare,
              })}
            />
          ) : null
        }
      />
      <StatsTile
        icon={Sparkles}
        label={t("events.kills.kpiPoints")}
        value={
          <span className="text-primary">
            {formatPoints(contextStats.totalPoints)}
            <span className="ml-1 text-sm font-medium text-primary/75">
              {t("events.common.pointsShort")}
            </span>
          </span>
        }
        detail={t("events.kills.kpiPerKill", {
          value: formatPoints(contextStats.avgPointsPerKill),
        })}
      />
      <StatsTile
        icon={Clock}
        label={t("events.kills.kpiTotalTime")}
        value={formatDuration(contextStats.totalTimeSeconds, "human")}
        detail={t("events.kills.kpiPerKill", {
          value: formatDuration(
            Math.round(contextStats.avgTimePerKillSeconds),
            "human",
          ),
        })}
      />
      <StatsTile
        icon={Moon}
        label={t("events.kills.kpiAvgAfk")}
        value={formatPercentage(contextStats.avgAfkPercentage)}
        detail={
          activeShare !== null ? (
            <MemberShareDetail
              share={activeShare}
              label={t("events.kills.kpiActiveShare", {
                percentage: formatPoints(activeShare),
              })}
            />
          ) : null
        }
      />
    </StatsTileGrid>
  );
};
