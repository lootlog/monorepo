import { Skeleton } from "@lootlog/ui/components/skeleton";
import { StatsTile } from "@lootlog/ui/components/stats-tile";
import { StatsTileGrid } from "@lootlog/ui/components/stats-tile-grid";
import { useTranslation } from "react-i18next";

export function StatisticsTilesSkeleton() {
  const { t } = useTranslation();

  const labels = [
    t("statistics.onlineTotal"),
    t("statistics.onlinePerDay"),
    t("statistics.killsPerHour"),
  ];

  return (
    <StatsTileGrid aria-busy className="sm:grid-cols-3">
      {labels.map((label) => (
        <StatsTile
          key={label}
          media={<Skeleton className="size-10 shrink-0 rounded-lg" />}
          label={label}
          value={<Skeleton className="h-7 w-24" />}
          detail={<Skeleton className="h-4 w-16" />}
        />
      ))}
    </StatsTileGrid>
  );
}
