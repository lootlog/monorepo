import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";
import { EventHeaderSkeleton } from "./components/header/event-header-skeleton";
import { SkeletonFilterBar } from "./components/skeleton-filter-bar";

export const EventStatisticsSkeleton = () => (
  <div aria-busy="true" className="min-h-0 flex-1 overflow-clip">
    <EventHeaderSkeleton tab="statistics" />
    <SkeletonFilterBar />
    <CardListSkeleton rows={8} card={<ListTileSkeleton media="none" />} />
  </div>
);
