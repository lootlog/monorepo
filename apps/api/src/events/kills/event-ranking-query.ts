import { and, eq, gte, isNull, lt, lte, or, sql, type SQL } from "drizzle-orm";
import {
  eventHeroKillTable,
  eventKillPointTable,
} from "#src/database/drizzle/event.schema";
import type { Scope } from "./event-point-recalculation.js";

export type ScoreFilter = Pick<Scope, "heroId" | "killId" | "from" | "to">;

export function selectedKills(scope: ScoreFilter) {
  const end = sql<Date>`least(${eventHeroKillTable.killedAt},${eventHeroKillTable.maxSpawnTimeAtKill})`;

  return and(
    scope.killId ? eq(eventHeroKillTable.id, scope.killId) : undefined,
    scope.from ? gte(end, new Date(scope.from).toISOString()) : undefined,
    scope.to ? lt(end, new Date(scope.to).toISOString()) : undefined,
  );
}

export const confirmedPoint = or(
  isNull(eventKillPointTable.confirmationDeadlineAt),
  lte(
    eventKillPointTable.confirmedAt,
    eventKillPointTable.confirmationDeadlineAt,
  ),
);

export const roundedPoints = (points: SQL) =>
  sql<number>`round((${points})::numeric, 4)::double precision`.mapWith(Number);

export const pointTotals = {
  totalPoints: roundedPoints(sql`sum(${eventKillPointTable.points})`),
  totalTimeSeconds:
    sql<number>`coalesce(sum(greatest(0,${eventKillPointTable.trackingDurationSeconds})),0)`.mapWith(
      Number,
    ),
  totalKills:
    sql<number>`count(*) filter (where ${eventHeroKillTable.outcome}='KILL')`.mapWith(
      Number,
    ),
  pointsModified: sql<boolean>`bool_or(${eventKillPointTable.manualAdjustmentPoints}<>0)`,
};
