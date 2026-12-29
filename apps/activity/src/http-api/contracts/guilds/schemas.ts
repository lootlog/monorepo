import * as Schema from "effect/Schema";
import {
  DATE_TIME_STRING_PATTERN,
  DateTimeString,
  DateTimeWithOffsetString,
  FiniteNumber,
  JsonValue,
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
  details: Schema.optionalKey(Schema.Record(Schema.String, JsonValue)),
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

const PaginatedActivitiesResponseDto = Schema.Struct({
  data: Schema.Array(ActivityResponse),
  nextCursor: Schema.optionalKey(ActivityCursor),
  hasMore: Schema.Boolean,
}).annotate({ identifier: "PaginatedActivitiesResponseDto" });

const ActorNameSuggestionsResponseDto = Schema.Struct({
  suggestions: Schema.Array(Schema.String),
}).annotate({ identifier: "ActorNameSuggestionsResponseDto" });

const WorldSuggestionsResponseDto = Schema.Struct({
  worlds: Schema.Array(Schema.String),
}).annotate({ identifier: "WorldSuggestionsResponseDto" });

const ClanNameSuggestionsResponseDto = Schema.Struct({
  suggestions: Schema.Array(Schema.String),
}).annotate({ identifier: "ClanNameSuggestionsResponseDto" });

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

const ActivityResponseDto = ActivityResponse.annotate({
  identifier: "ActivityResponseDto",
});

const DeleteActivityResponseDto = Schema.Struct({
  count: FiniteNumber,
}).annotate({ identifier: "DeleteActivityResponseDto" });

export const ListGuildActivityLogsPathParams = Schema.Struct({
  guildId: Schema.String,
});

export type ListGuildActivityLogsQuery = typeof ListGuildActivityLogsQuery.Type;

export const ListGuildActivityLogsQuery = ActivityListQuery;

export const ListGuildActivityLogs200 = PaginatedActivitiesResponseDto;

export const SuggestActorNamesPathParams = Schema.Struct({
  guildId: Schema.String,
});

export const SuggestActorNamesQuery = activitySuggestionsQuery(10);

export const SuggestActorNames200 = ActorNameSuggestionsResponseDto;

export const SuggestWorldsPathParams = Schema.Struct({
  guildId: Schema.String,
});

export const SuggestWorldsQuery = activitySuggestionsQuery(20);

export const SuggestWorlds200 = WorldSuggestionsResponseDto;

export const SuggestClanNamesPathParams = Schema.Struct({
  guildId: Schema.String,
});

export const SuggestClanNamesQuery = activitySuggestionsQuery(10);

export const SuggestClanNames200 = ClanNameSuggestionsResponseDto;

export const GetMemberActivityStatsPathParams = Schema.Struct({
  guildId: Schema.String,
});

export type GetMemberActivityStats200 = typeof GetMemberActivityStats200.Type;

export const GetMemberActivityStats200 = Schema.Array(
  MemberActivityStatsResponseDto,
);

export const GetActivityLogPathParams = Schema.Struct({
  guildId: Schema.String,
  id: Schema.String,
});

export type GetActivityLog200 = typeof GetActivityLog200.Type;

export const GetActivityLog200 = ActivityResponseDto;

export const DeleteActivityLogPathParams = Schema.Struct({
  guildId: Schema.String,
  id: Schema.String,
});

export const DeleteActivityLog200 = DeleteActivityResponseDto;
