import { Info, UserX } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "cn";
import { formatPoints } from "../../utils/format-points";
import { PointMark } from "./point-mark";

type KillPointValueProps = {
  point: { points: number; countsInRanking?: boolean };
  modified: boolean;
  unitClassName?: string;
};

export const KillPointValue = ({
  point,
  modified,
  unitClassName,
}: KillPointValueProps) => {
  const { t } = useTranslation();
  const counted = point.countsInRanking !== false;

  return (
    <div className="flex items-center justify-end gap-1">
      {!counted && (
        <PointMark icon={UserX} label={t("events.points.unconfirmed")} />
      )}
      {modified && (
        <PointMark icon={Info} label={t("events.points.modified")} />
      )}
      <span
        className={cn(
          "font-bold tabular-nums",
          counted ? "text-primary" : "text-muted-foreground",
        )}
      >
        {formatPoints(point.points)}
        {unitClassName && (
          <span className={cn("ml-1 text-xs font-medium", unitClassName)}>
            {t("events.common.pointsShort")}
          </span>
        )}
      </span>
    </div>
  );
};
