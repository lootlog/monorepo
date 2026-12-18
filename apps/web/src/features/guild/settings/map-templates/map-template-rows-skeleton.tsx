import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";

export const MapTemplateRowsSkeleton = () => (
  <CardListSkeleton rows={4} card={<ListTileSkeleton actions={2} />} />
);
