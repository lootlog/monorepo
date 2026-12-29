import { BattleStatisticsResponseSchemas } from "#src/battles/analytics/battle-statistics-response";
import { CursorPaginationSchema } from "#src/battles/analytics/pagination";
import * as Schema from "effect/Schema";
import { DateTimeString, FiniteNumber } from "@lootlog/schema/http-scalars";

const PlayerVsPlayerWarrior = Schema.Struct({
  name: Schema.String,
  lvl: FiniteNumber,
  prof: Schema.String,
  icon: Schema.String,
  fireDamage: FiniteNumber,
  frostDamage: FiniteNumber,
  lightningDamage: FiniteNumber,
  poisonDamageTaken: FiniteNumber,
  woundDamageTaken: FiniteNumber,
});

export const AbyssSeasonResponseDto =
  BattleStatisticsResponseSchemas.abyssSeason.annotate({
    identifier: "AbyssSeasonResponseDto",
  });

export const CombatProfileResponseDto =
  BattleStatisticsResponseSchemas.combatProfile.annotate({
    identifier: "CombatProfileResponseDto",
  });

export const ProfessionWinRateResponseDto =
  BattleStatisticsResponseSchemas.professionWinRate.annotate({
    identifier: "ProfessionWinRateResponseDto",
  });

export const HeadToHeadPaginatedResponseDto = Schema.Struct({
  records: BattleStatisticsResponseSchemas.headToHead,
  pagination: CursorPaginationSchema,
}).annotate({ identifier: "HeadToHeadPaginatedResponseDto" });

export const BattleRecordsResponseDto =
  BattleStatisticsResponseSchemas.records.annotate({
    identifier: "BattleRecordsResponseDto",
  });

export const PhGrowthDayResponseDto =
  BattleStatisticsResponseSchemas.phGrowth.annotate({
    identifier: "PhGrowthDayResponseDto",
  });

export const RatingGrowthDayResponseDto =
  BattleStatisticsResponseSchemas.ratingGrowth.annotate({
    identifier: "RatingGrowthDayResponseDto",
  });

export const PlayerVsPlayerPaginatedResponseDto = Schema.Struct({
  battles: Schema.Array(
    Schema.Struct({
      battleId: Schema.String,
      createdAt: DateTimeString,
      duration: FiniteNumber,
      winner: Schema.String,
      hasFlee: Schema.Boolean,
      matchmaking: Schema.Boolean,
      ratingDelta: Schema.Union([FiniteNumber, Schema.Null]),
      userRating: Schema.Union([FiniteNumber, Schema.Null]),
      opponentRating: Schema.Union([FiniteNumber, Schema.Null]),
      userWarrior: PlayerVsPlayerWarrior,
      opponentWarrior: PlayerVsPlayerWarrior,
    }),
  ),
  pagination: CursorPaginationSchema,
}).annotate({ identifier: "PlayerVsPlayerPaginatedResponseDto" });

export const BattleWarriorsSearchResponseDto = Schema.Struct({
  warriors: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      icon: Schema.String,
      prof: Schema.String,
      lvl: FiniteNumber,
    }),
  ),
}).annotate({ identifier: "BattleWarriorsSearchResponseDto" });
