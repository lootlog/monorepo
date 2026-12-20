import type { KillHistoryMemberEntry } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { PointsModifiedMark } from "../shared/points-modified-mark";
import { formatPoints } from "../../utils/format-points";
import { getMemberKillScoringViewModel } from "./member-kills-view-model";

type MemberKillPointsProps = {
  kill: KillHistoryMemberEntry;
};

export const MemberKillPoints = ({ kill }: MemberKillPointsProps) => {
  const { t } = useTranslation();

  const { point, hasManualPointsAdjustment } = getMemberKillScoringViewModel(
    kill,
    t,
  );

  return (
    <div className="flex items-center justify-end gap-1">
      {hasManualPointsAdjustment && <PointsModifiedMark />}
      <span className="font-bold text-primary tabular-nums">
        {formatPoints(point.points)}
        <span className="ml-1 hidden text-xs font-medium text-primary/75 sm:inline">
          {t("events.common.pointsShort")}
        </span>
      </span>
    </div>
  );
};
