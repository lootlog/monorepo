import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";

export const MyReservationsCardSkeleton = () => (
  <CardListSkeleton
    rows={2}
    card={<ListTileSkeleton className="py-1" actions={2} />}
  />
);
