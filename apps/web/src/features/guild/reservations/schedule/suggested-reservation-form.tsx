import { useState, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { getReservationDurationOptions } from "./find-nearest-free-reservation-range";
import { ReservationForm } from "./reservation-form";
import { useReservationAvailability } from "./use-reservation-availability";

type SuggestedReservationFormProps = Omit<
  ComponentProps<typeof ReservationForm>,
  "initialRange" | "notice"
>;

export function SuggestedReservationForm(props: SuggestedReservationFormProps) {
  const { t } = useTranslation();
  const [now] = useState(() => new Date());
  const { guildId, spotId, settings } = props;
  const durationMinutes = getReservationDurationOptions(settings)[0];

  const { availability, results } = useReservationAvailability({
    guildId,
    spotId,
    settings,
    now,
    durationMinutes,
  });

  if (
    durationMinutes !== undefined &&
    !availability.isFetchedAfterMount &&
    !availability.isPaused
  ) {
    return (
      <p role="status" className="p-4 text-sm text-muted-foreground sm:p-5">
        {t("reservations.schedule.header.findingNearestSlot")}
      </p>
    );
  }

  const notice =
    durationMinutes === undefined
      ? t("reservations.schedule.nearestFreeSlot.invalidSettings")
      : availability.isPaused
        ? t("common.init.offline.description")
        : availability.isError
          ? t("reservations.schedule.nearestFreeSlot.error")
          : !results.length
            ? t("reservations.schedule.nearestFreeSlot.fullyBooked")
            : undefined;

  return (
    <ReservationForm
      {...props}
      initialRange={notice ? undefined : results[0]}
      notice={notice}
    />
  );
}
