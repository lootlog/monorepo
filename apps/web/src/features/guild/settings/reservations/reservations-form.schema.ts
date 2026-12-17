import { Schema } from "effect";
import type { TFunction } from "i18next";
import { RESERVATION_TIME_GRANULARITY_OPTIONS } from "@lootlog/domain/reservations";

export const RESERVATION_NUMBER_FIELD_RANGES = {
  reservationMinDurationMinutes: { min: 5, max: 240, step: 5 },
  reservationMaxDurationMinutes: { min: 30, max: 720, step: 5 },
  reservationMaxAdvanceDays: { min: 1, max: 30, step: 1 },
  reservationActiveLimitPerSpot: { min: 1, max: 10, step: 1 },
} as const;

export type ReservationNumberFieldName =
  keyof typeof RESERVATION_NUMBER_FIELD_RANGES;

const createReservationsSettingsFormFields = (t: TFunction) => {
  const boundedInt = (name: ReservationNumberFieldName) => {
    const { min, max } = RESERVATION_NUMBER_FIELD_RANGES[name];
    const message = t("settings.reservations.validation.range", { min, max });

    return Schema.Number.check(
      Schema.isInt({ message }),
      Schema.isGreaterThanOrEqualTo(min, { message }),
      Schema.isLessThanOrEqualTo(max, { message }),
    );
  };

  return Schema.Struct({
    reservationMaxDurationMinutes: boundedInt("reservationMaxDurationMinutes"),
    reservationMinDurationMinutes: boundedInt("reservationMinDurationMinutes"),
    reservationTimeGranularityMinutes: Schema.Int.check(
      Schema.makeFilter((value) =>
        RESERVATION_TIME_GRANULARITY_OPTIONS.some(
          (granularity) => granularity === value,
        ),
      ),
    ),
    reservationMaxAdvanceDays: boundedInt("reservationMaxAdvanceDays"),
    reservationActiveLimitPerSpot: boundedInt("reservationActiveLimitPerSpot"),
  });
};

export const createReservationsSettingsFormSchema = (t: TFunction) =>
  Schema.toStandardSchemaV1(
    createReservationsSettingsFormFields(t).check(
      Schema.makeFilter((values) =>
        values.reservationMinDurationMinutes <=
        values.reservationMaxDurationMinutes
          ? undefined
          : {
              path: ["reservationMinDurationMinutes"],
              issue: t("settings.reservations.validation.minGreaterThanMax"),
            },
      ),
    ),
  );

export type ReservationsSettingsFormValues = ReturnType<
  typeof createReservationsSettingsFormFields
>["Type"];
