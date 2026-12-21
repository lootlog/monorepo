import * as Schema from "effect/Schema";
import {
  DateTimeWithOffsetString,
  DateTimeString,
  FiniteNumber,
  SafeInteger,
  NonNegativeSafeInteger,
} from "@lootlog/schema/http-scalars";

const ReservationAuthor = Schema.Struct({
  userId: Schema.NullOr(Schema.String),
  displayName: Schema.String,
  avatarUrl: Schema.NullOr(Schema.String),
});

const ReservationSourceOrganization = Schema.Struct({
  name: Schema.String,
  iconUrl: Schema.NullOr(Schema.String),
  isCurrent: Schema.Boolean,
  calendarPath: Schema.String.check(
    Schema.isPattern(new RegExp("^\\/.*", "u")),
  ),
});

const ReservationLimit = Schema.Number.check(Schema.isInt())
  .check(Schema.isLessThanOrEqualTo(9007199254740991))
  .check(Schema.isGreaterThan(0));

const ReservationEditingLimits = Schema.Struct({
  reservationMaxDurationMinutes: ReservationLimit,
  reservationMinDurationMinutes: ReservationLimit,
  reservationTimeGranularityMinutes: ReservationLimit,
  reservationMaxAdvanceDays: ReservationLimit,
});

const ReservationReminderMinutes = Schema.NullOr(
  Schema.Literals([0, 5, 15, 30]),
);

const ReservationComment = Schema.String.check(Schema.isMaxLength(128));

const reservationFields = {
  id: SafeInteger,
  spotId: Schema.String,
  spotName: Schema.String,
  startsAt: DateTimeString,
  endsAt: DateTimeString,
  comment: Schema.NullOr(Schema.String),
  createdAt: DateTimeString,
  author: ReservationAuthor,
  sourceOrganization: ReservationSourceOrganization,
  isMine: Schema.Boolean,
  canEdit: Schema.Boolean,
  canCancel: Schema.Boolean,
  editingConstraints: Schema.NullOr(ReservationEditingLimits),
  reminderMinutesBefore: ReservationReminderMinutes,
};

export const ReservationSpotsResponse = Schema.Array(
  Schema.Struct({
    id: Schema.String,
    name: Schema.String,
    level: SafeInteger,
    images: Schema.Array(Schema.String),
    maps: Schema.Array(Schema.String),
    isPinned: Schema.Boolean,
    isAvailableNow: Schema.Boolean,
    availableUntil: Schema.NullOr(DateTimeString),
    activeReservationCount: NonNegativeSafeInteger,
    hasPartnerReservations: Schema.Boolean,
    currentReservation: Schema.NullOr(Schema.Struct(reservationFields)),
    nextReservation: Schema.NullOr(Schema.Struct(reservationFields)),
  }),
).annotate({ identifier: "ReservationSpotsResponseDto" });

export type ReservationSpotsResponse = typeof ReservationSpotsResponse.Type;

export const ReservationWindowResponse = Schema.Struct({
  items: Schema.Array(Schema.Struct(reservationFields)),
  window: Schema.Struct({
    from: DateTimeString,
    to: DateTimeString,
  }),
}).annotate({ identifier: "ReservationWindowResponseDto" });

export type ReservationWindowResponse = typeof ReservationWindowResponse.Type;

export const CreateReservationRequest = Schema.Struct({
  startsAt: DateTimeWithOffsetString,
  endsAt: DateTimeWithOffsetString,
  comment: Schema.optionalKey(ReservationComment),
  reminderMinutesBefore: Schema.optionalKey(ReservationReminderMinutes),
}).annotate({ identifier: "CreateReservationDto" });

export type CreateReservationRequest = typeof CreateReservationRequest.Type;

export const ReservationResponse = Schema.Struct(reservationFields).annotate({
  identifier: "ReservationResponseDto",
});

export type ReservationResponse = typeof ReservationResponse.Type;

export const MyReservationsResponse = Schema.Struct({
  items: Schema.Array(Schema.Struct(reservationFields)),
}).annotate({ identifier: "MyReservationsResponseDto" });

export type MyReservationsResponse = typeof MyReservationsResponse.Type;

export const UpdateReservationRequest = Schema.Struct({
  startsAt: Schema.optionalKey(DateTimeWithOffsetString),
  endsAt: Schema.optionalKey(DateTimeWithOffsetString),
  comment: Schema.optionalKey(Schema.NullOr(ReservationComment)),
  reminderMinutesBefore: Schema.optionalKey(ReservationReminderMinutes),
})
  .check(
    Schema.makeFilter((data) => Object.keys(data).length > 0, {
      message: "At least one editable field is required",
    }),
  )
  .annotate({ identifier: "UpdateReservationDto" });

export type UpdateReservationRequest = typeof UpdateReservationRequest.Type;

export const OrganizationReservationParams = Schema.Struct({
  guildId: Schema.String,
});

export type OrganizationReservationParams =
  typeof OrganizationReservationParams.Type;

export const ReservationSpotParams = Schema.Struct({
  spotId: Schema.String,
  guildId: Schema.String,
});

export type ReservationSpotParams = typeof ReservationSpotParams.Type;

export const ReservationWindowQuery = Schema.Struct({
  from: DateTimeWithOffsetString,
  to: DateTimeWithOffsetString,
});

export type ReservationWindowQuery = typeof ReservationWindowQuery.Type;

export const OrganizationReservationParamsWithId = Schema.Struct({
  reservationId: FiniteNumber,
  guildId: Schema.String,
});

export type OrganizationReservationParamsWithId =
  typeof OrganizationReservationParamsWithId.Type;

export const MyReservationsQuery = Schema.Struct({
  status: Schema.optionalKey(
    Schema.Literals(["upcoming", "past"]).annotate({ default: "upcoming" }),
  ),
});

export type MyReservationsQuery = typeof MyReservationsQuery.Type;

export const ReservationParams = Schema.Struct({
  reservationId: FiniteNumber,
});

export type ReservationParams = typeof ReservationParams.Type;
