import { mapMembership } from "./event-map-membership.js";
import { hourlyActivity } from "../analytics/event-hourly-activity.js";
import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import { Effect } from "effect";
import type { eventMapCoverageGapTable } from "#src/database/drizzle/event.schema";
import { presenceTotals } from "../kills/event-presence-intervals.js";
import { clipToWindow } from "#src/events/monitoring/tracking-window";
import type { EventSummaryStore } from "#src/events/monitoring/event-summary.repository";

type CoverageGapType = typeof eventMapCoverageGapTable.$inferSelect.gapType;

interface MemberStat {
  memberId: number;
  name: string;
  avatar: string | null;
  timeSeconds: number;
  afkSeconds: number;
  afkPercentage: number;
  maps: string[];
}

interface MapStat {
  mapId: string;
  mapName: string;
  coverageSeconds: number;
  activeMsByHour?: number[];
  activeRangeMs?: [number, number];
  gapSeconds: number;
}

interface GapTimelineEntry {
  mapId: string;
  mapName: string;
  gapType: CoverageGapType;
  startedAt: Date;
  endedAt: Date | null;
  durationSeconds: number;
}

export const makeEventSummary = (repository: EventSummaryStore) => {
  const logContext = Effect.annotateLogs({ context: "EventSummary" });

  return {
    findPresenceLogs: repository.findPresenceLogs,
    createWindowSummary(
      heroNpcId: string,
      killId: string | null,
      windowOpenedAt: Date,
      windowClosedAt: Date,
      minSpawnTime: Date,
      maxSpawnTime: Date,
      wasManualClose: boolean,
      evidence?: {
        assignedMode: boolean;
        maps: Effect.Success<ReturnType<EventSummaryStore["findMaps"]>>;
        logs: Effect.Success<ReturnType<EventSummaryStore["findPresenceLogs"]>>;
      },
    ) {
      return Effect.gen(function* () {
        const membership = mapMembership(
          evidence?.maps ?? (yield* repository.findMaps(heroNpcId)),
          windowOpenedAt,
          windowClosedAt,
        );

        const maps = membership.maps;

        if (maps.length === 0) {
          yield* Effect.logDebug({
            message: "No maps for hero, skipping summary creation",
            heroNpcId,
          }).pipe(logContext);

          return;
        }

        const mapIds = maps.map((m) => m.id);
        const mapNameById = new Map(maps.map((m) => [m.id, m.mapName]));

        const [rawLogs, rawGaps] = yield* Effect.all(
          [
            evidence
              ? Effect.succeed(evidence.logs)
              : repository.findPresenceLogs(
                  mapIds,
                  windowOpenedAt,
                  windowClosedAt,
                ),
            repository.findGaps(heroNpcId, windowOpenedAt, windowClosedAt),
          ],
          { concurrency: "unbounded" },
        );

        const presenceLogs = evidence
          ? rawLogs
          : membership.observations(rawLogs);

        const gaps = membership.observations(rawGaps);

        const totalWindowSeconds = Math.max(
          0,
          Math.round(
            (windowClosedAt.getTime() - windowOpenedAt.getTime()) / 1000,
          ),
        );

        const memberStats: MemberStat[] = [];

        for (const [memberId, logs] of Map.groupBy(
          presenceLogs,
          (log) => log.memberId,
        )) {
          const member = logs[0]?.member;

          if (!member) continue;

          const { timeSeconds, afkSeconds, afkPercentage, wasPresent } =
            presenceTotals(logs, windowOpenedAt, windowClosedAt);

          if (!wasPresent) continue;
          memberStats.push({
            memberId,
            name: member.name,
            avatar: member.avatar,
            timeSeconds,
            afkSeconds,
            afkPercentage,
            maps: [
              ...new Set(
                logs.flatMap((log) => mapNameById.get(log.mapId) ?? []),
              ),
            ],
          });
        }

        memberStats.sort((a, b) => b.timeSeconds - a.timeSeconds);

        const byMap = Map.groupBy(
          presenceLogs.filter(
            (log) =>
              !log.isAfk &&
              (log.eligible ||
                (evidence?.assignedMode && log.sessionId === null)),
          ),
          (log) => log.mapId,
        );

        const mapStatsMap = new Map<string, MapStat>();

        let coverageMs = 0,
          capacityMs = 0;

        for (const map of maps) {
          const bounds = membership.bounds(map);
          capacityMs += bounds.end.getTime() - bounds.start.getTime();

          const { activeMs, activeIntervals } = presenceTotals(
            byMap.get(map.id) ?? [],
            windowOpenedAt,
            windowClosedAt,
          );

          coverageMs += activeMs;

          const stat: MapStat = {
            mapId: map.id,
            mapName: map.mapName,
            coverageSeconds: Math.round(activeMs / 1000),
            activeMsByHour: hourlyActivity(
              windowOpenedAt,
              windowClosedAt,
              activeIntervals,
            ),
            gapSeconds: 0,
          };

          if (bounds.start > windowOpenedAt || bounds.end < windowClosedAt)
            stat.activeRangeMs = [
              bounds.start.getTime() - windowOpenedAt.getTime(),
              bounds.end.getTime() - windowOpenedAt.getTime(),
            ];
          mapStatsMap.set(map.id, stat);
        }

        let totalUncoveredSeconds = 0;
        let totalUnassignedSeconds = 0;
        const gapsTimeline: GapTimelineEntry[] = [];

        for (const gap of gaps) {
          const { start: clippedStart, end: clippedEnd } = clipToWindow({
            start: gap.startedAt,
            end: gap.endedAt,
            windowStart: windowOpenedAt,
            windowEnd: windowClosedAt,
          });

          const durationSeconds = Math.max(
            0,
            Math.round((clippedEnd.getTime() - clippedStart.getTime()) / 1000),
          );

          if (gap.gapType === "UNCOVERED") {
            totalUncoveredSeconds += durationSeconds;
          } else {
            totalUnassignedSeconds += durationSeconds;
          }

          const mapStat = mapStatsMap.get(gap.mapId);

          if (mapStat) {
            mapStat.gapSeconds += durationSeconds;
          }

          gapsTimeline.push({
            mapId: gap.mapId,
            mapName: mapNameById.get(gap.mapId) || "Unknown",
            gapType: gap.gapType,
            startedAt: clippedStart,
            endedAt: clippedEnd,
            durationSeconds,
          });
        }

        const mapStats: MapStat[] = Array.from(mapStatsMap.values());

        const totalCoverageSeconds = Math.round(coverageMs / 1000);

        const coveragePercentage =
          capacityMs > 0
            ? Math.round((coverageMs / capacityMs) * 10000) / 100
            : 0;

        const deleted = yield* repository
          .saveSummary({
            data: {
              heroNpcId,
              killId,
              windowOpenedAt,
              windowClosedAt,
              minSpawnTime,
              maxSpawnTime,
              wasManualClose,
              totalWindowSeconds,
              totalCoverageSeconds,
              totalUncoveredSeconds,
              totalUnassignedSeconds,
              coveragePercentage,
              memberStats,
              mapStats,
              gapsTimeline,
            },
            mapIds,
            heroNpcId,
            windowOpenedAt,
            windowClosedAt,
          })
          .pipe(
            withAdapterSpan("events.summary.save", "events.summary.drizzle"),
          );

        yield* Effect.logInfo({
          message: "Created respawn window summary",
          heroNpcId,
          killId,
          totalWindowSeconds,
          coveragePercentage,
          memberCount: memberStats.length,
          deletedLogs: deleted.deletedLogs,
          deletedGaps: deleted.deletedGaps,
        }).pipe(logContext);
      }).pipe(Effect.withSpan("events.summary.createWindow"));
    },
  };
};

export type EventSummary = ReturnType<typeof makeEventSummary>;
