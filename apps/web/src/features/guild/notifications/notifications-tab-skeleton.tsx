import { Skeleton } from "@lootlog/ui/components/skeleton";
import { FilterBar } from "@/components/common/filter-bar";
import { InlineSearchFieldSkeleton } from "@/components/common/inline-search-field-skeleton";
import type { ReactNode } from "react";

export const NotificationsTabSkeleton = ({
  actions,
  children,
}: {
  actions?: ReactNode;
  children: ReactNode;
}) => (
  <div aria-busy="true">
    <FilterBar
      search={<InlineSearchFieldSkeleton />}
      createAction={
        !actions && (
          <>
            <Skeleton className="size-10 rounded-lg" />
            <Skeleton
              data-toolbar-create
              className="h-10 w-28 rounded-control"
            />
          </>
        )
      }
    >
      {actions}
    </FilterBar>
    {children}
  </div>
);
