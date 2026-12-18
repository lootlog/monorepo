import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useTranslation } from "react-i18next";
import { RelativeTime } from "@/components/common/relative-time";
import { useMinuteTimestamp } from "@/hooks/utils/use-minute-timestamp";

type StatsComputedAtProps = {
  computedAt?: string;
  isLoading?: boolean;
};

export const StatsComputedAt = ({
  computedAt,
  isLoading,
}: StatsComputedAtProps) => {
  const { t } = useTranslation();
  const now = useMinuteTimestamp();

  if (!computedAt && !isLoading) return null;

  return (
    <p className="flex flex-wrap items-center gap-x-1.5 border-b border-border px-4 py-2 text-xs text-muted-foreground sm:px-6">
      {t("common.stats.computedAt")}
      {computedAt ? (
        <RelativeTime at={computedAt} now={now} />
      ) : (
        <Skeleton render={<span />} className="h-4 w-20" />
      )}
    </p>
  );
};
