import { ListTileSkeleton } from "@/components/common/list-tile-skeleton";
import { FilterBar } from "@/components/common/filter-bar";
import { InlineSearchFieldSkeleton } from "@/components/common/inline-search-field-skeleton";
import type { ComponentProps, ReactNode } from "react";
import { SettingsTabSkeleton } from "@/components/common/settings-tab-skeleton";

type SettingsListSkeletonProps = {
  createAction?: ReactNode;
  tile?: ComponentProps<typeof ListTileSkeleton>;
  tiles?: number;
};

export const SettingsListSkeleton = ({
  createAction,
  tile,
  tiles = 8,
}: SettingsListSkeletonProps) => (
  <SettingsTabSkeleton>
    <FilterBar
      search={<InlineSearchFieldSkeleton />}
      createAction={createAction}
    />
    {Array.from({ length: tiles }, (_, index) => (
      <ListTileSkeleton key={index} {...tile} />
    ))}
  </SettingsTabSkeleton>
);
