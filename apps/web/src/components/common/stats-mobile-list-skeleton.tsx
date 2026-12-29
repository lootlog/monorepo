import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { SkeletonLine } from "@lootlog/ui/components/skeleton-line";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { cn } from "cn";

type StatsMobileListSkeletonProps = {
  media: "name" | "npcTile" | "item";
  rows?: number;
};

export const StatsMobileListSkeleton = ({
  media,
  rows = 10,
}: StatsMobileListSkeletonProps) => (
  <ul aria-hidden="true">
    {Array.from({ length: rows }, (_, index) => (
      <li
        key={index}
        data-list-tile
        className={cn(
          media === "item"
            ? "py-3"
            : "flex min-h-14 flex-col justify-center py-2",
          LIST_TILE_RULE_CLASS,
          LIST_TILE_INSET_CLASS,
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          <Skeleton className="size-6 shrink-0 rounded-md" />
          {media === "item" ? (
            <Skeleton className="size-8 shrink-0 rounded-lg" />
          ) : (
            media === "npcTile" && (
              <Skeleton className="h-10 w-8 shrink-0 rounded-lg" />
            )
          )}
          <div className="flex min-w-0 flex-1 flex-col">
            <div
              className={cn("text-sm", media === "npcTile" && "leading-tight")}
            >
              <SkeletonLine className="h-3.5 w-32 max-w-full" />
            </div>
            {media !== "name" && (
              <div className="text-xs">
                <SkeletonLine className="h-3 w-24 max-w-full" />
              </div>
            )}
          </div>
          <div className="shrink-0 text-sm">
            <SkeletonLine className="h-3.5 w-10" />
          </div>
        </div>
      </li>
    ))}
  </ul>
);
