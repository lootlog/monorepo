import { ThemeLoadingArt } from "@/themes/adapters";
import {
  FEED_ROW_CLASS,
  FEED_LOOT_CLASS,
  FEED_ORGANIZATIONS_CLASS,
} from "./live-feed-layout";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { useTranslation } from "react-i18next";
import { cn } from "cn";
import {
  LIST_GROUP_HEADING_CLASS,
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";

export function LiveFeedSkeleton() {
  const { t } = useTranslation();

  return (
    <div
      className="@container relative"
      role="status"
      aria-label={t("common.loading")}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-10 grid place-items-center empty:hidden"
      >
        <ThemeLoadingArt />
      </div>
      <div
        aria-hidden="true"
        className="motion-reduce:[&_[data-slot=skeleton]]:animate-none"
      >
        <div className={cn(LIST_GROUP_HEADING_CLASS, LIST_TILE_INSET_CLASS)}>
          <Skeleton className="h-3 w-28" />
        </div>
        {Array.from({ length: 8 }, (_, index) => {
          const hasLoot = index % 3 === 1;

          return (
            <div
              key={index}
              className={cn(FEED_ROW_CLASS, LIST_TILE_RULE_CLASS)}
            >
              <Skeleton className="size-10" />
              <div className="flex min-w-0 flex-col gap-1.5">
                <Skeleton
                  className={cn("h-4 max-w-full", hasLoot ? "w-40" : "w-32")}
                />
                <Skeleton className="h-3 w-52 max-w-full" />
              </div>
              {hasLoot && (
                <div className={FEED_LOOT_CLASS}>
                  <Skeleton className="size-9" />
                </div>
              )}
              <Skeleton className="hidden @2xl:block @2xl:col-start-4 @2xl:row-start-1 h-3 w-20 justify-self-end" />
              <Skeleton
                className={cn(FEED_ORGANIZATIONS_CLASS, "size-6 rounded-md")}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
