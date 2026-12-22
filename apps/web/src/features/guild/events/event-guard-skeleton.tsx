import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { EventHeaderSkeleton } from "./components/header/event-header-skeleton";
import { SkeletonFilterBar } from "./components/skeleton-filter-bar";

export const EventGuardSkeleton = () => (
  <ScrollArea data-under-top-bar className="h-full" aria-busy="true">
    <EventHeaderSkeleton tab="guard" />
    <SkeletonFilterBar />
    <CardListSkeleton rows={8} card={<ListTileSkeleton actions={1} />} />
  </ScrollArea>
);
