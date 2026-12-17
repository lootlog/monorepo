import * as Schema from "effect/Schema";
import {
  DATE_TIME_STRING_PATTERN,
  DateTimeWithOffsetString,
  DateTimeString,
  FiniteNumber,
  PageSize,
} from "@lootlog/schema/http-scalars";
import { ActivityCursor } from "#src/activities/activity-cursor";

const ActivityType = Schema.Literals(["CONNECT_EVENT", "DISCONNECT_EVENT"]);

const ActivitySource = Schema.Literals(["GAME", "WEB_APP"]);

const ActivityListQuery = Schema.Struct({
  type: Schema.optionalKey(Schema.Array(ActivityType)),
  source: Schema.optionalKey(Schema.Array(ActivitySource)),
  userId: Schema.optionalKey(Schema.String),
  playerName: Schema.optionalKey(Schema.String),
  clanName: Schema.optionalKey(Schema.String),
  world: Schema.optionalKey(Schema.String),
  startDate: Schema.optionalKey(DateTimeWithOffsetString),
  endDate: Schema.optionalKey(DateTimeWithOffsetString),
  cursor: Schema.optionalKey(ActivityCursor),
  limit: Schema.optionalKey(PageSize.annotate({ default: 50 })),
});

const activitySuggestionsQuery = (defaultLimit: number) =>
  Schema.Struct({
    search: Schema.optionalKey(
      Schema.String.check(
        Schema.isMaxLength(50).annotate({
          expected: "a value with a length of at most 50",
        }),
      ),
    ),
    limit: Schema.optionalKey(
      Schema.Number.annotate({ default: defaultLimit })
        .check(Schema.isInt().annotate({ expected: "an integer" }))
        .check(
          Schema.isGreaterThanOrEqualTo(1).annotate({
            expected: "a value greater than or equal to 1",
          }),
        )
        .check(
          Schema.isLessThanOrEqualTo(50).annotate({
            expected: "a value less than or equal to 50",
          }),
        ),
    ),
  });

const ActivityResponse = Schema.Struct({
  id: Schema.String,
  userId: Schema.String,
  guildId: Schema.String,
  discordId: Schema.String,
  type: ActivityType,
  source: ActivitySource,
  createdAt: DateTimeString,
  world: Schema.optionalKey(Schema.Union([Schema.String, Schema.Null])),
  details: Schema.optionalKey(
    Schema.Record(
      Schema.String,
      Schema.Json.annotate({ expected: "JSON value" }),
    ),
  ),
  actorSnapshot: Schema.optionalKey(
    Schema.Struct({
      id: Schema.String,
      accountId: FiniteNumber,
      characterId: FiniteNumber,
      name: Schema.String,
      clanName: Schema.optionalKey(Schema.Union([Schema.String, Schema.Null])),
      clanId: Schema.optionalKey(Schema.Union([FiniteNumber, Schema.Null])),
      icon: Schema.String,
      lvl: FiniteNumber,
      prof: Schema.String,
      source: ActivitySource,
      createdAt: DateTimeString,
    }),
  ),
});

type PaginatedActivitiesResponseDto =
  typeof PaginatedActivitiesResponseDto.Type;

const PaginatedActivitiesResponseDto = Schema.Struct({
  data: Schema.Array(ActivityResponse),
  nextCursor: Schema.optionalKey(ActivityCursor),
  hasMore: Schema.Boolean,
}).annotate({ identifier: "PaginatedActivitiesResponseDto" });

type ActorNameSuggestionsResponseDto_Output =
  typeof ActorNameSuggestionsResponseDto_Output.Type;

const ActorNameSuggestionsResponseDto_Output = Schema.Struct({
  suggestions: Schema.Array(Schema.String),
}).annotate({ identifier: "ActorNameSuggestionsResponseDto_Output" });

type WorldSuggestionsResponseDto_Output =
  typeof WorldSuggestionsResponseDto_Output.Type;

const WorldSuggestionsResponseDto_Output = Schema.Struct({
  worlds: Schema.Array(Schema.String),
}).annotate({ identifier: "WorldSuggestionsResponseDto_Output" });

type ClanNameSuggestionsResponseDto_Output =
  typeof ClanNameSuggestionsResponseDto_Output.Type;

const ClanNameSuggestionsResponseDto_Output = Schema.Struct({
  suggestions: Schema.Array(Schema.String),
}).annotate({ identifier: "ClanNameSuggestionsResponseDto_Output" });

type MemberActivityStatsResponseDto =
  typeof MemberActivityStatsResponseDto.Type;

const MemberActivityStatsResponseDto = Schema.Struct({
  guildId: Schema.String,
  discordId: Schema.String,
  source: ActivitySource,
  lastSeenAt: Schema.optionalKey(
    Schema.Union([
      Schema.String.check(
        Schema.isPattern(new RegExp(DATE_TIME_STRING_PATTERN, "u")).annotate({
          expected: `a string matching the RegExp ${DATE_TIME_STRING_PATTERN}`,
        }),
      ),
      Schema.Null,
    ]).annotate({ format: "date-time" }),
  ),
  visitCount: FiniteNumber,
  activeSessionCount: FiniteNumber,
  createdAt: DateTimeString,
  updatedAt: DateTimeString,
}).annotate({ identifier: "MemberActivityStatsResponseDto" });

type ActivityResponseDto = typeof ActivityResponseDto.Type;

const ActivityResponseDto = ActivityResponse.annotate({
  identifier: "ActivityResponseDto",
});

type DeleteActivityResponseDto_Output =
  typeof DeleteActivityResponseDto_Output.Type;

const DeleteActivityResponseDto_Output = Schema.Struct({
  count: FiniteNumber,
}).annotate({ identifier: "DeleteActivityResponseDto_Output" });

export type ListGuildActivityLogsPathParams =
  typeof ListGuildActivityLogsPathParams.Type;

export const ListGuildActivityLogsPathParams = Schema.Struct({
  guildId: Schema.String,
});

export type ListGuildActivityLogsQuery = typeof ListGuildActivityLogsQuery.Type;

export const ListGuildActivityLogsQuery = ActivityListQuery;

export type ListGuildActivityLogs200 = typeof ListGuildActivityLogs200.Type;

export const ListGuildActivityLogs200 = PaginatedActivitiesResponseDto;

export type SuggestActorNamesPathParams =
  typeof SuggestActorNamesPathParams.Type;

export const SuggestActorNamesPathParams = Schema.Struct({
  guildId: Schema.String,
});

export type SuggestActorNamesQuery = typeof SuggestActorNamesQuery.Type;

export const SuggestActorNamesQuery = activitySuggestionsQuery(10);

export type SuggestActorNames200 = typeof SuggestActorNames200.Type;

export const SuggestActorNames200 = ActorNameSuggestionsResponseDto_Output;

export type SuggestWorldsPathParams = typeof SuggestWorldsPathParams.Type;

export const SuggestWorldsPathParams = Schema.Struct({
  guildId: Schema.String,
});

export type SuggestWorldsQuery = typeof SuggestWorldsQuery.Type;

export const SuggestWorldsQuery = activitySuggestionsQuery(20);

export type SuggestWorlds200 = typeof SuggestWorlds200.Type;

export const SuggestWorlds200 = WorldSuggestionsResponseDto_Output;

export type SuggestClanNamesPathParams = typeof SuggestClanNamesPathParams.Type;

export const SuggestClanNamesPathParams = Schema.Struct({
  guildId: Schema.String,
});

export type SuggestClanNamesQuery = typeof SuggestClanNamesQuery.Type;

export const SuggestClanNamesQuery = activitySuggestionsQuery(10);

export type SuggestClanNames200 = typeof SuggestClanNames200.Type;

export const SuggestClanNames200 = ClanNameSuggestionsResponseDto_Output;

export type GetMemberActivityStatsPathParams =
  typeof GetMemberActivityStatsPathParams.Type;

export const GetMemberActivityStatsPathParams = Schema.Struct({
  guildId: Schema.String,
});

export type GetMemberActivityStats200 = typeof GetMemberActivityStats200.Type;

export const GetMemberActivityStats200 = Schema.Array(
  MemberActivityStatsResponseDto,
);

export type GetActivityLogPathParams = typeof GetActivityLogPathParams.Type;

export const GetActivityLogPathParams = Schema.Struct({
  guildId: Schema.String,
  id: Schema.String,
});

export type GetActivityLog200 = typeof GetActivityLog200.Type;

export const GetActivityLog200 = ActivityResponseDto;

export type DeleteActivityLogPathParams =
  typeof DeleteActivityLogPathParams.Type;

export const DeleteActivityLogPathParams = Schema.Struct({
  guildId: Schema.String,
  id: Schema.String,
});

export type DeleteActivityLog200 = typeof DeleteActivityLog200.Type;

export const DeleteActivityLog200 = DeleteActivityResponseDto_Output;
