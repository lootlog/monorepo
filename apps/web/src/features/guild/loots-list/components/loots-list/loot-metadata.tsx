import { useTranslation } from "react-i18next";
import { cn } from "cn";
import { upperFirst } from "es-toolkit";
import { Calendar, Globe, MapPin, Users, Package } from "lucide-react";
import { MetaItem } from "@/components/common/meta-item";

export const LootMetadata = ({
  world,
  location,
  date,
  counts,
}: {
  world?: string;
  location: string;
  date: string;
  counts?: { players: number; items: number };
}) => {
  const { t } = useTranslation();

  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums",
        counts && "justify-between",
      )}
    >
      {world && (
        <MetaItem
          icon={Globe}
          label={t("loots.list.worldLabel")}
          className="min-h-5 shrink-0"
        >
          {upperFirst(world)}
        </MetaItem>
      )}
      <MetaItem
        icon={MapPin}
        className={
          counts
            ? "min-h-5 min-w-32 flex-1"
            : "min-h-5 min-w-0 max-w-full whitespace-normal"
        }
        title={location}
      >
        <span className={counts ? "min-w-0 truncate" : "wrap-anywhere"}>
          {location}
        </span>
      </MetaItem>
      <div
        className={cn(
          "flex min-h-5 shrink-0 items-center gap-x-3",
          !counts && "@max-[34rem]:basis-full",
        )}
      >
        <MetaItem icon={Calendar} label={t("loots.details.obtainedAt")}>
          {date}
        </MetaItem>
        {counts && (
          <>
            <MetaItem
              icon={Users}
              label={t("statistics.feedPlayersCountLabel")}
            >
              {counts.players}
            </MetaItem>
            <MetaItem
              icon={Package}
              label={t("statistics.feedItemsCountLabel")}
            >
              {counts.items}
            </MetaItem>
          </>
        )}
      </div>
    </div>
  );
};
