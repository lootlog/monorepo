import {
  boundedInteger,
  Count,
  FiniteNumber,
  WorldParam,
} from "@lootlog/schema/http-scalars";
import { Schema } from "effect";
import { NpcType } from "./schemas.js";

const NullableNumber = Schema.NullOr(FiniteNumber);

const NullableString = Schema.NullOr(Schema.String);

export const CharacterIdQuery = Schema.optionalKey(
  Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(100)),
);

export const characterNeedsWorld = Schema.makeFilter(
  ({ world, characterId }: { world?: string; characterId?: string }) =>
    characterId === undefined || world !== undefined,
  { expected: "a world alongside characterId" },
);

export const UserStatsDays = Schema.Literals([7, 30, 90, 365]);

export const KILL_RANKING_LIMIT = 500;

export const UserKillAnalyticsQuery = Schema.Struct({
  npcLimit: Schema.optionalKey(
    boundedInteger(1, KILL_RANKING_LIMIT).annotate({
      default: KILL_RANKING_LIMIT,
    }),
  ),
  days: Schema.optionalKey(UserStatsDays),
  world: Schema.optionalKey(WorldParam),
  npcType: Schema.optionalKey(NpcType),
  characterId: CharacterIdQuery,
}).check(characterNeedsWorld);

export type UserKillAnalyticsQuery = typeof UserKillAnalyticsQuery.Type;

export const UserKillActivityQuery = Schema.Struct({
  world: Schema.optionalKey(WorldParam),
  characterId: CharacterIdQuery,
}).check(characterNeedsWorld);

export type UserKillActivityQuery = typeof UserKillActivityQuery.Type;

const KillAnalyticsMeta = Schema.Struct({
  characterId: NullableString,
  trackedSince: NullableString,
  endDate: Schema.String,
  coverage: Schema.Literals(["complete", "partial", "unavailable"]),
});

const DailyActivity = Schema.Struct({
  date: Schema.String,
  kills: NullableNumber,
  partial: Schema.Boolean,
});

const NpcAnalytics = Schema.Struct({
  world: Schema.String,
  npcId: FiniteNumber,
  npcName: Schema.String,
  npcType: Schema.String,
  npcLvl: FiniteNumber,
  npcProf: NullableString,
  npcIcon: NullableString,
  totalKills: Count,
  deltaKills: FiniteNumber,
  deltaPercent: NullableNumber,
});

export const UserKillActivityResponse = Schema.Struct({
  daily: Schema.Array(
    Schema.Struct({
      ...DailyActivity.fields,
      worlds: Schema.Array(Schema.String),
    }),
  ),
}).annotate({ identifier: "UserKillActivityResponseDto" });

export type UserKillActivityResponse = typeof UserKillActivityResponse.Type;

export const UserKillAnalyticsResponse = Schema.Struct({
  meta: KillAnalyticsMeta,
  overview: Schema.Struct({
    totalKills: Count,
    averagePerDay: NullableNumber,
    currentStreak: Count,
    longestStreak: Count,
  }),
  daily: Schema.Array(DailyActivity),
  comparison: Schema.Struct({
    deltaKills: FiniteNumber,
    deltaPercent: NullableNumber,
  }),
  records: Schema.Struct({
    bestDay: Schema.NullOr(
      Schema.Struct({ startDate: Schema.String, kills: Count }),
    ),
  }),
  hourlyWeekday: Schema.Array(
    Schema.Struct({ weekday: Count, hour: Count, kills: Count }),
  ),
  types: Schema.Array(
    Schema.Struct({
      npcType: Schema.String,
      totalKills: Count,
    }),
  ),
  npcs: Schema.Array(NpcAnalytics),
  worlds: Schema.Array(
    Schema.Struct({
      world: Schema.String,
      totalKills: Count,
      deltaKills: FiniteNumber,
      deltaPercent: NullableNumber,
      share: FiniteNumber,
    }),
  ),
}).annotate({ identifier: "UserKillAnalyticsResponseDto" });

export type UserKillAnalyticsResponse = typeof UserKillAnalyticsResponse.Type;

export const UserKillCharactersResponse = Schema.Struct({
  characters: Schema.Array(
    Schema.Struct({
      characterId: Schema.String,
      world: Schema.String,
      name: NullableString,
      level: NullableNumber,
      profession: NullableString,
      icon: NullableString,
    }),
  ),
}).annotate({ identifier: "UserKillCharactersResponseDto" });

export type UserKillCharactersResponse = typeof UserKillCharactersResponse.Type;
