import { CardListSkeleton } from "@lootlog/ui/components/card-list-skeleton";
import { ListTileSkeleton } from "@lootlog/ui/components/list-tile-skeleton";
import { TableRowsSkeleton } from "@/components/ui/table-rows-skeleton";

export const AbyssSeasonsListSkeleton = () => (
  <TableRowsSkeleton
    rows={6}
    withHeader
    trailingColumns={6}
    rowContent="text"
    mobileList={
      <CardListSkeleton rows={6} card={<ListTileSkeleton media="none" />} />
    }
  />
);
