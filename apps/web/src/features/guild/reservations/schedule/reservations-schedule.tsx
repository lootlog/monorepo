import { useState } from "react";
import { useParams } from "@tanstack/react-router";
import { SpotSchedule } from "./spot-schedule";

export function ReservationsSchedule() {
  const { guildId, reservationId: spotId } = useParams({
    from: "/_authenticated/$guildId/reservations/$reservationId",
  });

  const [date, setDate] = useState(() => new Date());

  return (
    <SpotSchedule
      key={JSON.stringify([guildId, spotId])}
      date={date}
      setDate={setDate}
      guildId={guildId}
      spotId={spotId}
    />
  );
}
