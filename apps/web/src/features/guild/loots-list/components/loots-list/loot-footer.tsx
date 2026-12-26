import { useTranslation } from "react-i18next";
import { upperFirst } from "es-toolkit";
import { Calendar, Globe, MapPin, Users, Package } from "lucide-react";
import { MetaItem } from "@/components/common/meta-item";

export const LootFooter = ({
  world,
  location,
  date,
  playersCount,
  itemsCount,
}: {
  world?: string;
  location: string;
  date: string;
  playersCount: number;
  itemsCount: number;
}) => {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 tabular-nums">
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
        className="min-h-5 min-w-32 flex-1"
        title={location}
      >
        <span className="min-w-0 truncate">{location}</span>
      </MetaItem>
      <div className="flex min-h-5 shrink-0 items-center gap-x-3">
        <MetaItem icon={Calendar}>{date}</MetaItem>
        <MetaItem icon={Users} label={t("statistics.feedPlayersCountLabel")}>
          {playersCount}
        </MetaItem>
        <MetaItem icon={Package} label={t("statistics.feedItemsCountLabel")}>
          {itemsCount}
        </MetaItem>
      </div>
    </div>
  );
};
