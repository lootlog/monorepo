import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useTranslation } from "react-i18next";

export function RecentKillsSkeleton({ rows }: { rows: number }) {
  const { t } = useTranslation();

  return (
    <div
      className="@container/kills min-w-0"
      aria-busy="true"
      aria-label={t("events.kills.loading")}
    >
      <div className="flex h-10 items-center border-b border-border bg-sidebar px-4">
        <Skeleton className="h-3 w-24" />
      </div>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className="flex h-14 items-center border-b border-border"
        >
          <Skeleton className="mx-4 h-3 w-4 shrink-0" />
          <Skeleton className="h-10 w-8 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1 space-y-1.5 px-2">
            <Skeleton className="h-3 w-32 max-w-full" />
            <Skeleton className="h-3 w-20 max-w-full" />
          </div>
          <Skeleton className="mx-4 hidden h-3 w-24 @md/kills:block" />
          <Skeleton className="mx-4 hidden h-3 w-20 @xs/kills:block" />
        </div>
      ))}
    </div>
  );
}
