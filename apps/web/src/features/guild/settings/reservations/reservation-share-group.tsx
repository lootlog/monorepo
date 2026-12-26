import { ListGroupHeading } from "@lootlog/ui/components/list-group-heading";
import type { ReactNode } from "react";
import { ReservationShareTileSkeleton } from "./reservation-share-tile-skeleton";

export const ReservationShareGroup = ({
  id,
  title,
  count,
  isPending,
  empty,
  children,
}: {
  id: string;
  title: string;
  count: number | undefined;
  isPending: boolean;
  empty: ReactNode;
  children: ReactNode;
}) => (
  <section aria-labelledby={id} aria-busy={isPending}>
    <ListGroupHeading id={id} count={count}>
      {title}
    </ListGroupHeading>
    {isPending ? (
      <div aria-hidden="true">
        <ReservationShareTileSkeleton />
      </div>
    ) : count ? (
      <ul>{children}</ul>
    ) : (
      empty
    )}
  </section>
);
