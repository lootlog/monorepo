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
  GUILD_ANNOUNCEMENT_MAX_LENGTH,
  GuildAnnouncementText,
} from "@lootlog/schema/guild-announcement";
import { ErrorKey } from "#src/guilds/error-key";

const GuildPermissionsResponse = Schema.Struct({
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

const ManageableGuildResponse = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  icon: Schema.optionalKey(Schema.NullOr(Schema.String)),
}).annotate({ identifier: "ManageableOrganizationResponse" });

export type UpdateGuildConfigRequest = typeof UpdateGuildConfigRequest.Type;

export const UpdateGuildConfigRequest = Schema.Struct({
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

export type UserGuildPermissionsResponse =
  typeof UserGuildPermissionsResponse.Type;

export const UserGuildPermissionsResponse = Schema.Array(
  GuildPermissionsResponse,
);

export const ManageableGuildsResponse = Schema.Array(ManageableGuildResponse);

export const GuildPath = Schema.Struct({
  guildId: Schema.String,
});

export const GuildWorldsResponse = Schema.Array(Schema.String);

export const GuildCapabilitiesResponse = Schema.Array(CapabilitySchema);

export type GuildAnnouncement = typeof GuildAnnouncement.Type;

export const GuildAnnouncement = Schema.Struct({
  text: GuildAnnouncementText,
  enabled: Schema.Boolean,
  updatedAt: DateTimeString,
}).annotate({ identifier: "OrganizationAnnouncementDto" });

export const GuildAnnouncementResponse = Schema.NullOr(
  GuildAnnouncement,
).annotate({ identifier: "OrganizationAnnouncementResponseDto" });

export type UpdateGuildAnnouncementRequest =
  typeof UpdateGuildAnnouncementRequest.Type;

export const UpdateGuildAnnouncementRequest = Schema.Struct({
  text: Schema.String.check(
    Schema.isTrimmed(),
    Schema.isMaxLength(GUILD_ANNOUNCEMENT_MAX_LENGTH),
  ),
  enabled: Schema.Boolean,
})
  .check(
    Schema.makeFilter(({ text, enabled }) => !enabled || text.length > 0, {
      message: "An enabled announcement needs text",
    }),
  )
  .annotate({ identifier: "UpdateOrganizationAnnouncementDto" });
