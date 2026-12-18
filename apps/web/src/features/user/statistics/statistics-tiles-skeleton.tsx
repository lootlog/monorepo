import { Skeleton } from "@lootlog/ui/components/skeleton";
import { StatsTile } from "@lootlog/ui/components/stats-tile";
import { StatsTileGrid } from "@lootlog/ui/components/stats-tile-grid";
import { useTranslation } from "react-i18next";

export function StatisticsTilesSkeleton({
  section,
}: {
  section: "records" | "playTime";
}) {
  const { t } = useTranslation();

  const labels =
    section === "records"
      ? [
          t("statistics.favouriteNpc"),
          t("kills.records.bestDay"),
          t("kills.records.streak"),
          t("statistics.whenYouKill"),
        ]
      : [
          t("statistics.onlineTotal"),
          t("statistics.onlinePerDay"),
          t("statistics.killsPerHour"),
          t("statistics.longestOnline"),
        ];

  return (
    <StatsTileGrid aria-busy className="sm:grid-cols-2 xl:grid-cols-4">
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
