import { Schema } from "effect";
import {
  DateTimeString,
  NonEmptyString,
  PageCursor,
  PageSize,
  NonNegativeSafeInteger as Count,
} from "@lootlog/schema/http-scalars";
import { RankingPeriodQuery } from "#src/contracts/events/schemas";

export const ActivityQuery = Schema.Struct({
  ...RankingPeriodQuery.fields,
  heroId: Schema.optionalKey(NonEmptyString),
});

export const WindowHistoryQuery = Schema.Struct({
  ...ActivityQuery.fields,
  cursor: Schema.optionalKey(PageCursor),
  limit: Schema.optionalKey(PageSize),
  outcome: Schema.optionalKey(Schema.Literals(["CANCELLED", "REVIEW"])),
});

export const EventWindowHistory = Schema.Struct({
  items: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      heroId: Schema.String,
      name: Schema.String,
      openedAt: DateTimeString,
      minSpawnTime: DateTimeString,
      maxSpawnTime: DateTimeString,
      closedAt: Schema.NullOr(DateTimeString),
      outcome: Schema.Literals(["CANCELLED", "REVIEW"]),
      reason: Schema.optionalKey(Schema.String),
    }),
  ),
  nextCursor: Schema.NullOr(Schema.String),
}).annotate({ identifier: "EventWindowHistory" });

export const EventActivityReport = Schema.Struct({
  members: Schema.Array(
    Schema.Struct({
      memberId: Count,
      name: Schema.String,
      windows: Count,
      creditedSeconds: Count,
      creditedSamples: Count,
      activeSeconds: Count,
      activeSamples: Count,
      nightShifts: Count,
      intervalSamples: Count,
      fights: Count,
      fightSamples: Count,
      finds: Count,
      findSamples: Count,
      reliefs: Count,
      longestStreak: Count,
      mostMaps: Count,
      mostCharacters: Count,
      peakSamples: Count,
    }),
  ),
  maps: Schema.Array(
    Schema.Struct({
      mapId: Schema.String,
      name: Schema.String,
      heroId: Schema.String,
      target: Schema.String,
      windows: Count,
      availableSeconds: Count,
      activeSeconds: Count,
      unassignedSeconds: Count,
      uncoveredSeconds: Count,
      gaps: Count,
      worstKillId: Schema.NullOr(Schema.String),
    }),
  ),
  hours: Schema.Array(
    Schema.Struct({
      weekday: Count,
      hour: Count,
      availableSeconds: Count,
      activeSeconds: Count,
    }),
  ),
  targets: Schema.Array(
    Schema.Struct({
      heroId: Schema.String,
      name: Schema.String,
      kills: Count,
      effort: Count,
      cancelled: Count,
      unresolved: Count,
      peakMaps: Count,
      peakSamples: Count,
    }),
  ),
  settlements: Count,
  summaries: Count,
  hourlySamples: Count,
  unknownReliefs: Count,
}).annotate({ identifier: "EventActivityReport" });
