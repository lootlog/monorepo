import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import {
  LIST_BAND_HEADING_CLASS,
  LIST_GROUP_HEADING_CLASS,
  LIST_TILE_INSET_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { Skeleton } from "@lootlog/ui/components/skeleton";
import { cn } from "cn";
import { NotificationRuleRowSkeleton } from "./notification-rule-row-skeleton";

const GROUP_SIZES = [3, 4];

export const NotificationRuleGroupsSkeleton = () => (
  <div aria-hidden="true">
    {GROUP_SIZES.map((size, groupIndex) => (
      <div key={groupIndex}>
        <div
          className={cn(
            LIST_GROUP_HEADING_CLASS,
            LIST_TILE_INSET_CLASS,
            LIST_BAND_HEADING_CLASS,
          )}
        >
          <Skeleton className="h-3.5 w-44" />
        </div>
        <CardListSkeleton rows={size} card={<NotificationRuleRowSkeleton />} />
      </div>
    ))}
  </div>
);
