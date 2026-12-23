import type { KillHistoryMemberEntry } from "@lootlog/client/main";
import { useTranslation } from "react-i18next";
import { KillPointValue } from "../shared/kill-point-value";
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
    <KillPointValue
      point={point}
      modified={hasManualPointsAdjustment}
      unitClassName="hidden sm:inline"
    />
  );
};
