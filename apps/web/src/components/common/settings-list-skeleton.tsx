import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";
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
    <CardListSkeleton rows={tiles} card={<ListTileSkeleton {...tile} />} />
  </SettingsTabSkeleton>
);
