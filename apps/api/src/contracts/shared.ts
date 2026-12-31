import { HttpApiSchema } from "effect/http-api";
import * as Schema from "effect/Schema";
import {
  FiniteNumber,
  PositiveSafeInteger,
} from "@lootlog/schema/http-scalars";
import { NpcTypeSchema } from "@lootlog/schema/npc-type";

export const ClockTime = Schema.String.check(
  Schema.isPattern(new RegExp("^([01]\\d|2[0-3]):([0-5]\\d)$", "u")),
);

export const PngCard = Schema.Uint8Array.pipe(
  HttpApiSchema.asUint8Array({ contentType: "image/png" }),
);

export const StatusOk = Schema.Struct({
  status: Schema.Literal("OK"),
}).annotate({ identifier: "StatusOkResponseDto" });

export const organizationSummaryFields = {
  id: Schema.String,
  name: Schema.String,
  icon: Schema.optionalKey(Schema.NullOr(Schema.String)),
  vanityUrl: Schema.optionalKey(Schema.NullOr(Schema.String)),
  ownerId: Schema.String,
  publicStatsCardEnabled: Schema.Boolean,
};

export const OrganizationSummary = Schema.Struct({
  ...organizationSummaryFields,
  banner: Schema.optionalKey(Schema.NullOr(Schema.String)),
  reservationMaxDurationMinutes: FiniteNumber,
  reservationMinDurationMinutes: FiniteNumber,
  reservationTimeGranularityMinutes: FiniteNumber,
  reservationMaxAdvanceDays: FiniteNumber,
  reservationActiveLimitPerSpot: FiniteNumber,
  lootDrawExcludedNpcTypes: Schema.Array(NpcTypeSchema),
}).annotate({ identifier: "GuildResponseDto" });

export const SuccessResponse = Schema.Struct({
  success: Schema.Boolean,
}).annotate({ identifier: "SuccessResponseDto" });

export const MemberSummary = Schema.Struct({
  id: FiniteNumber,
  name: Schema.String,
  avatar: Schema.NullOr(Schema.String),
  userId: Schema.String,
}).annotate({ identifier: "MemberSummary" });

export type MemberSummary = typeof MemberSummary.Type;

const MAX_MEMBER_ID = 2_147_483_647;

export const MemberIdParam = PositiveSafeInteger.check(
  Schema.isLessThanOrEqualTo(MAX_MEMBER_ID),
);
