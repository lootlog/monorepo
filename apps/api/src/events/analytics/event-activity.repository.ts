import {
  and,
  asc,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  lt,
  or,
  type AnyColumn,
} from "drizzle-orm";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import {
  eventHeroKillTable as kills,
  eventKillPointTable as points,
  eventMapAssignmentHistoryTable as shifts,
  eventRespawnWindowSummaryTable as summaries,
  eventWindowTable as windows,
} from "#src/database/drizzle/event.schema";
import { memberTable as members } from "#src/database/drizzle/organization.schema";
import type {
  ActivityQuery,
  WindowHistoryQuery,
} from "./event-activity.schema.js";

type Period = typeof ActivityQuery.Type;

export const activityBatchSize = 100;

const during = (column: AnyColumn, { from, to }: Period) =>
  and(
    from ? gte(column, new Date(from)) : undefined,
    to ? lt(column, new Date(to)) : undefined,
  );

const windowFilter = (ids: string[], range: Period) =>
  and(
    inArray(windows.heroNpcId, ids),
    inArray(windows.outcome, ["CANCELLED", "REVIEW"]),
    during(windows.openedAt, range),
  );

export const makeEventActivityStore = (db: ApiDatabaseValue) => ({
  outstanding(ids: string[], range: Period) {
    return db
      .select({
        heroId: windows.heroNpcId,
        outcome: windows.outcome,
        total: count(),
      })
      .from(windows)
      .where(windowFilter(ids, range))
      .groupBy(windows.heroNpcId, windows.outcome);
  },
  history(
    ids: string[],
    range: typeof WindowHistoryQuery.Type,
    limit: number,
    before?: { openedAt: string; id: string },
  ) {
    return db
      .select({
        id: windows.id,
        heroId: windows.heroNpcId,
        openedAt: windows.openedAt,
        minSpawnTime: windows.minSpawnTime,
        maxSpawnTime: windows.maxSpawnTime,
        closedAt: windows.closedAt,
        outcome: windows.outcome,
        reason: windows.reason,
      })
      .from(windows)
      .where(
        and(
          windowFilter(ids, range),
          range.outcome && eq(windows.outcome, range.outcome),
          before &&
            or(
              lt(windows.openedAt, new Date(before.openedAt)),
              and(
                eq(windows.openedAt, new Date(before.openedAt)),
                lt(windows.id, before.id),
              ),
            ),
        ),
      )
      .orderBy(desc(windows.openedAt), desc(windows.id))
      .limit(limit + 1);
  },
  reliefs(guildId: string, ids: string[], range: Period) {
    return db
      .select({
        memberId: shifts.memberId,
        name: members.name,
        accepted: shifts.acceptedRelief,
        total: count(),
      })
      .from(shifts)
      .innerJoin(
        members,
        and(eq(members.guildId, guildId), eq(members.id, shifts.memberId)),
      )
      .where(
        and(inArray(shifts.heroNpcId, ids), during(shifts.assignedAt, range)),
      )
      .groupBy(shifts.memberId, members.name, shifts.acceptedRelief);
  },
  settled(
    ids: string[],
    range: Period,
    after?: { killedAt: Date; id: string },
  ) {
    return db
      .select({
        id: kills.id,
        heroId: kills.heroNpcId,
        at: kills.killedAt,
        min: kills.minSpawnTimeAtKill,
        evidence: kills.scoringEvidence,
        outcome: kills.outcome,
        start: summaries.windowOpenedAt,
        end: summaries.windowClosedAt,
        maps: summaries.mapStats,
        gaps: summaries.gapsTimeline,
      })
      .from(kills)
      .leftJoin(
        summaries,
        and(
          eq(summaries.killId, kills.id),
          eq(summaries.heroNpcId, kills.heroNpcId),
        ),
      )
      .where(
        and(
          inArray(kills.heroNpcId, ids),
          during(kills.killedAt, range),
          after &&
            or(
              gt(kills.killedAt, after.killedAt),
              and(eq(kills.killedAt, after.killedAt), gt(kills.id, after.id)),
            ),
        ),
      )
      .orderBy(asc(kills.killedAt), asc(kills.id))
      .limit(activityBatchSize);
  },
  participants(guildId: string, ids: string[]) {
    return db
      .select({
        killId: points.killId,
        memberId: points.memberId,
        name: members.name,
        credited: points.trackingDurationSeconds,
        presence: points.timeOnMapSeconds,
        afk: points.afkPercentage,
        maps: points.mapPresenceData,
      })
      .from(points)
      .innerJoin(
        members,
        and(eq(members.id, points.memberId), eq(members.guildId, guildId)),
      )
      .where(inArray(points.killId, ids));
  },
});
