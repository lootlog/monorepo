import * as Schema from "effect/Schema";
import { MemberRole } from "#src/contracts/roles/schemas";
import { DateTimeString, FiniteNumber } from "@lootlog/schema/http-scalars";

export const MemberProfile = Schema.Struct({
  id: FiniteNumber,
  userId: Schema.String,
  guildId: Schema.String,
  type: Schema.Literals(["OWNER", "ADMIN", "USER", "BOT"]),
  name: Schema.String,
  avatar: Schema.optionalKey(Schema.NullOr(Schema.String)),
  banner: Schema.optionalKey(Schema.NullOr(Schema.String)),
  active: Schema.Boolean,
  roles: Schema.Array(MemberRole),
  globalUserId: Schema.optionalKey(Schema.NullOr(Schema.String)),
  lastDiscordSyncAt: Schema.optionalKey(Schema.NullOr(DateTimeString)),
  lastDiscordAttemptAt: Schema.optionalKey(Schema.NullOr(DateTimeString)),
  lastDiscordStatus: Schema.optionalKey(Schema.NullOr(Schema.String)),
  isStale: Schema.optionalKey(Schema.Boolean),
  staleWarning: Schema.optionalKey(Schema.String),
  refreshQueued: Schema.optionalKey(Schema.Boolean),
  nextRefreshAt: Schema.optionalKey(Schema.NullOr(DateTimeString)),
  updatedAt: DateTimeString,
});

export const NullableMemberResponse = Schema.NullOr(MemberProfile).annotate({
  identifier: "NullableMemberResponseDto",
});

export const MemberResponse = MemberProfile.annotate({
  identifier: "MemberResponseDto",
});

export type MemberLootlogConfigSummaryResponse =
  typeof MemberLootlogConfigSummaryResponse.Type;

export const MemberLootlogConfigSummaryResponse = Schema.Struct({
  memberUserId: Schema.String,
  guildId: Schema.String,
  isActive: Schema.Boolean,
  configuredCharacterCount: FiniteNumber,
  enabledCharacterCount: FiniteNumber,
  characters: Schema.Array(
    Schema.Struct({
      accountId: Schema.String,
      characterId: Schema.String,
      enabledForGuild: Schema.Boolean,
      characterName: Schema.NullOr(Schema.String),
      world: Schema.NullOr(Schema.String),
      icon: Schema.NullOr(Schema.String),
      metadataStatus: Schema.Literals([
        "resolved",
        "missing_snapshot",
        "invalid_character_ref",
      ]),
    }),
  ),
}).annotate({ identifier: "MemberLootlogConfigSummaryResponseDto" });

const MemberReferenceResponse = Schema.Struct({
  id: FiniteNumber,
  userId: Schema.String,
  globalUserId: Schema.NullOr(Schema.String),
  name: Schema.String,
  displayName: Schema.NullOr(Schema.String),
  username: Schema.NullOr(Schema.String),
  avatar: Schema.optionalKey(Schema.NullOr(Schema.String)),
  globalAvatar: Schema.NullOr(Schema.String),
  bannerUrl: Schema.NullOr(Schema.String),
  color: Schema.NullOr(FiniteNumber),
  roles: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      color: Schema.NullOr(FiniteNumber),
    }),
  ),
  joinedAt: Schema.NullOr(DateTimeString),
  active: Schema.Boolean,
}).annotate({ identifier: "MemberReferenceResponseDto" });

const MemberSummaryResponse = Schema.Struct({
  id: FiniteNumber,
  userId: Schema.String,
  name: Schema.String,
  avatar: Schema.optionalKey(Schema.NullOr(Schema.String)),
  color: Schema.optionalKey(Schema.NullOr(FiniteNumber)),
}).annotate({ identifier: "MemberSummaryResponseDto" });

export const MemberRefreshJobResponse = Schema.Struct({
  id: FiniteNumber,
  guildId: Schema.String,
  status: Schema.Literals(["PENDING", "PROCESSING", "COMPLETED", "FAILED"]),
  totalMembers: FiniteNumber,
  processedMembers: FiniteNumber,
  failedMembers: FiniteNumber,
  createdAt: DateTimeString,
  nextAvailableAt: DateTimeString,
  completedAt: Schema.optionalKey(Schema.NullOr(DateTimeString)),
}).annotate({ identifier: "MemberRefreshJobResponseDto" });

export const NullableMemberRefreshJobResponse = Schema.NullOr(
  MemberRefreshJobResponse,
).annotate({ identifier: "NullableMemberRefreshJobResponseDto" });

export const CurrentMemberOrganizationPath = Schema.Struct({
  guildId: Schema.String.annotate({ examples: ["guild_123"] }),
});

export const MemberPath = Schema.Struct({
  discordId: Schema.String.annotate({ examples: ["user_123"] }),
  guildId: Schema.String.annotate({ examples: ["guild_123"] }),
});

export const MemberOrganizationPath = Schema.Struct({
  guildId: Schema.String.annotate({ examples: ["guild_123"] }),
});

export const MembersQuery = Schema.Struct({
  includeInactive: Schema.optionalKey(Schema.Boolean),
});

export const MembersResponse = Schema.Array(MemberResponse);

export type MemberReferencesResponse = typeof MemberReferencesResponse.Type;

export const MemberReferencesResponse = Schema.Array(MemberReferenceResponse);

export type MemberSummariesResponse = typeof MemberSummariesResponse.Type;

export const MemberSummariesResponse = Schema.Array(MemberSummaryResponse);

export const MemberRefreshJobPath = Schema.Struct({
  jobId: FiniteNumber,
  guildId: Schema.String.annotate({ examples: ["guild_123"] }),
});
