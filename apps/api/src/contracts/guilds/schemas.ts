import { CapabilitySchema } from "@lootlog/schema/permissions";
import {
  discordPermissionFields,
  DiscordGuildSyncStatus,
} from "@lootlog/schema/discord";
import * as Schema from "effect/Schema";
import {
  NonEmptyString,
  SafeInteger,
  DateTimeString,
  FiniteNumber,
} from "@lootlog/schema/http-scalars";
import { RESERVATION_TIME_GRANULARITY_OPTIONS } from "@lootlog/domain/reservations";
import { NpcTypeSchema } from "@lootlog/schema/npc-type";
import {
  ORGANIZATION_ANNOUNCEMENT_MAX_LENGTH,
  OrganizationAnnouncementText,
} from "@lootlog/schema/organization-announcement";
import { ErrorKey } from "#src/guilds/error-key";

const OrganizationPermissionsResponse = Schema.Struct({
  guild: Schema.Struct({ id: Schema.String, ownerId: Schema.String }),
  roles: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      lvlRangeFrom: FiniteNumber,
      lvlRangeTo: FiniteNumber,
      permissions: Schema.Array(CapabilitySchema),
    }),
  ),
}).annotate({ identifier: "UserGuildPermissionsDto" });

type ManageableOrganizationResponse =
  typeof ManageableOrganizationResponse.Type;

const ManageableOrganizationResponse = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  icon: Schema.optionalKey(Schema.NullOr(Schema.String)),
}).annotate({ identifier: "ManageableOrganizationResponse" });

export type UpdateOrganizationConfigRequest =
  typeof UpdateOrganizationConfigRequest.Type;

export const UpdateOrganizationConfigRequest = Schema.Struct({
  vanityUrl: Schema.optionalKey(Schema.NullOr(NonEmptyString)),
  publicStatsCardEnabled: Schema.optionalKey(Schema.Boolean),
  reservationMaxDurationMinutes: Schema.optionalKey(
    Schema.Number.check(Schema.isInt())
      .check(Schema.isGreaterThanOrEqualTo(30))
      .check(Schema.isLessThanOrEqualTo(720)),
  ),
  reservationMinDurationMinutes: Schema.optionalKey(
    Schema.Number.check(Schema.isInt())
      .check(Schema.isGreaterThanOrEqualTo(5))
      .check(Schema.isLessThanOrEqualTo(240)),
  ),
  reservationTimeGranularityMinutes: Schema.optionalKey(
    SafeInteger.check(
      Schema.makeFilter(
        (value) =>
          RESERVATION_TIME_GRANULARITY_OPTIONS.some(
            (granularity) => granularity === value,
          ),
        { message: ErrorKey.GUILDS_RESERVATION_TIME_GRANULARITY_INVALID },
      ),
    ),
  ),
  reservationMaxAdvanceDays: Schema.optionalKey(
    Schema.Number.check(Schema.isInt())
      .check(Schema.isGreaterThanOrEqualTo(1))
      .check(Schema.isLessThanOrEqualTo(30)),
  ),
  reservationActiveLimitPerSpot: Schema.optionalKey(
    Schema.Number.check(Schema.isInt())
      .check(Schema.isGreaterThanOrEqualTo(1))
      .check(Schema.isLessThanOrEqualTo(10)),
  ),
  lootDrawExcludedNpcTypes: Schema.optionalKey(
    Schema.Array(NpcTypeSchema).check(
      Schema.isMaxLength(NpcTypeSchema.literals.length),
    ),
  ),
}).annotate({ identifier: "UpdateGuildConfigDto" });

export type DiscordGuildSyncStateResponse =
  typeof DiscordGuildSyncStateResponse.Type;

export const DiscordGuildSyncStateResponse = Schema.Struct({
  guildId: Schema.String,
  status: DiscordGuildSyncStatus,
  ...discordPermissionFields,
  channelCount: SafeInteger,
  selectableChannelCount: SafeInteger,
  lastAttemptAt: Schema.NullOr(DateTimeString),
  lastSuccessAt: Schema.NullOr(DateTimeString),
  lastError: Schema.NullOr(Schema.String),
  createdAt: DateTimeString,
  updatedAt: DateTimeString,
}).annotate({ identifier: "DiscordGuildSyncStateResponseDto" });

export type UserOrganizationPermissionsResponse =
  typeof UserOrganizationPermissionsResponse.Type;

export const UserOrganizationPermissionsResponse = Schema.Array(
  OrganizationPermissionsResponse,
);

export type ManageableOrganizationsResponse =
  typeof ManageableOrganizationsResponse.Type;

export const ManageableOrganizationsResponse = Schema.Array(
  ManageableOrganizationResponse,
);

export type OrganizationPath = typeof OrganizationPath.Type;

export const OrganizationPath = Schema.Struct({
  guildId: Schema.String,
});

export type OrganizationWorldsResponse = typeof OrganizationWorldsResponse.Type;

export const OrganizationWorldsResponse = Schema.Array(Schema.String);

export type OrganizationCapabilitiesResponse =
  typeof OrganizationCapabilitiesResponse.Type;

export const OrganizationCapabilitiesResponse = Schema.Array(CapabilitySchema);

export type OrganizationAnnouncement = typeof OrganizationAnnouncement.Type;

export const OrganizationAnnouncement = Schema.Struct({
  text: OrganizationAnnouncementText,
  enabled: Schema.Boolean,
  updatedAt: DateTimeString,
}).annotate({ identifier: "OrganizationAnnouncementDto" });

export type OrganizationAnnouncementResponse =
  typeof OrganizationAnnouncementResponse.Type;

export const OrganizationAnnouncementResponse = Schema.NullOr(
  OrganizationAnnouncement,
).annotate({ identifier: "OrganizationAnnouncementResponseDto" });

export type UpdateOrganizationAnnouncementRequest =
  typeof UpdateOrganizationAnnouncementRequest.Type;

export const UpdateOrganizationAnnouncementRequest = Schema.Struct({
  text: Schema.String.check(
    Schema.isTrimmed(),
    Schema.isMaxLength(ORGANIZATION_ANNOUNCEMENT_MAX_LENGTH),
  ),
  enabled: Schema.Boolean,
})
  .check(
    Schema.makeFilter(({ text, enabled }) => !enabled || text.length > 0, {
      message: "An enabled announcement needs text",
    }),
  )
  .annotate({ identifier: "UpdateOrganizationAnnouncementDto" });
