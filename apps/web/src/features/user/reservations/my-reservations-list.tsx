import { useState, type ReactNode } from "react";
import type { MyReservationsResponseDtoItemsItem } from "@lootlog/client/main";
import { EditMyReservationDialog } from "./edit-my-reservation-dialog";
import { MyReservationListItem } from "./my-reservation-list-item";
import { useCancelMyReservation } from "./use-cancel-my-reservation";

type MyReservationsListProps = {
  reservations: MyReservationsResponseDtoItemsItem[];
  editable: boolean;
  empty: ReactNode;
};

export function MyReservationsList({
  reservations,
  editable,
  empty,
}: MyReservationsListProps) {
  const cancelMutation = useCancelMyReservation();

  const [editingReservation, setEditingReservation] =
    useState<MyReservationsResponseDtoItemsItem | null>(null);

  return (
    <>
      {reservations.length > 0 ? (
        <ul>
          {reservations.map((reservation) => (
            <MyReservationListItem
              key={reservation.id}
              reservation={reservation}
              showEdit={editable}
              showCancel={editable}
              cancelDisabled={cancelMutation.isPending}
              cancelPending={
                cancelMutation.isPending &&
                cancelMutation.variables?.pathParams.reservationId ===
                  reservation.id
              }
              onEdit={() => setEditingReservation(reservation)}
              onCancel={async () => {
                await cancelMutation.mutateAsync({
                  pathParams: { reservationId: reservation.id },
                });
              }}
            />
          ))}
        </ul>
      ) : (
        empty
      )}
      <EditMyReservationDialog
        reservation={editingReservation}
        open={editingReservation !== null}
        onOpenChange={(open) => {
          if (!open) setEditingReservation(null);
        }}
      />
    </>
  );
}
