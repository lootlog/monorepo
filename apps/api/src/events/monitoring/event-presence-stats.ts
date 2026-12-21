import { presenceTotals } from "../kills/event-presence-intervals.js";
import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import { queryEventHero } from "#src/events/event-scope-query";
import { and, asc, eq, inArray } from "drizzle-orm";
import { Clock, Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventMapTable,
  eventMapToMemberTable,
  eventPresenceLogTable,
} from "#src/database/drizzle/event.schema";
import { memberTable } from "#src/database/drizzle/organization.schema";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import { HeroPresenceStatsResponse } from "#src/events/monitoring/event-monitoring-response.schema";
import type { EventReadCache } from "#src/events/catalog/event-read-cache.service";
import type { MemberSummary } from "#src/contracts/shared";

export const makeEventPresenceStats = (
  database: typeof ApiDatabase.Service,
  cache: EventReadCache,
) => {
  const load = (guildId: string, eventId: string, heroNpcId: string) =>
    Effect.gen(function* () {
      const heroRows = yield* queryEventHero(
        database,
        guildId,
        eventId,
        heroNpcId,
      );

      const hero = heroRows[0];

      if (!hero) {
        return yield* new ResourceNotFoundError("Hero not found");
      }

      const maps = yield* database
        .select({ id: eventMapTable.id })
        .from(eventMapTable)
        .where(eq(eventMapTable.heroNpcId, heroNpcId));

      const mapIds = maps.map(({ id }) => id);

      const [assignments, presenceRows] = yield* Effect.all(
        mapIds.length === 0
          ? [Effect.succeed([]), Effect.succeed([])]
          : [
              database
                .select({ member: memberTable })
                .from(eventMapToMemberTable)
                .innerJoin(
                  memberTable,
                  eq(memberTable.id, eventMapToMemberTable.B),
                )
                .where(
                  and(
                    inArray(eventMapToMemberTable.A, mapIds),
                    eq(memberTable.active, true),
                  ),
                ),
              database
                .select({ log: eventPresenceLogTable, member: memberTable })
                .from(eventPresenceLogTable)
                .innerJoin(
                  memberTable,
                  eq(memberTable.id, eventPresenceLogTable.memberId),
                )
                .where(inArray(eventPresenceLogTable.mapId, mapIds))
                .orderBy(asc(eventPresenceLogTable.startedAt)),
            ],
        { concurrency: "unbounded" },
      );

      const eventStart = hero.event.startsAt ?? hero.event.createdAt;

      const now = yield* Clock.currentTimeMillis;

      const eventEnd = new Date(
        Math.min(now, hero.event.endsAt?.getTime() ?? now),
      );

      const totalEventSeconds = Math.max(
        0,
        Math.round(
          ((eventEnd.getTime() - eventStart.getTime()) * maps.length) / 1000,
        ),
      );

      const logs = presenceRows.map(({ log }) => log);
      const byMember = Map.groupBy(logs, (log) => log.memberId);

      const byMap = Map.groupBy(
        logs.filter((log) => log.eligible && !log.isAfk),
        (log) => log.mapId,
      );

      const members = new Map<number, MemberSummary>();

      for (const {
        member: { id, avatar, userId, name },
      } of [...assignments, ...presenceRows])
        members.set(id, { id, avatar, userId, name });
      let totalCoverageMs = 0;

      for (const rows of byMap.values())
        totalCoverageMs += presenceTotals(rows, eventStart, eventEnd).activeMs;
      const totalCoverageSeconds = Math.round(totalCoverageMs / 1000);

      return {
        totalCoverageSeconds,
        totalEventSeconds,
        presencePercentage:
          totalEventSeconds > 0
            ? Math.round((totalCoverageSeconds / totalEventSeconds) * 10_000) /
              100
            : 0,
        memberStats: [...members.values()]
          .map((member) => {
            const stats = presenceTotals(
              byMember.get(member.id) ?? [],
              eventStart,
              eventEnd,
            );

            return {
              member,
              totalTimeSeconds: stats.timeSeconds,
              afkTimeSeconds: stats.afkSeconds,
              afkPercentage: stats.afkPercentage,
            };
          })
          .sort(
            (left, right) => right.totalTimeSeconds - left.totalTimeSeconds,
          ),
      };
    }).pipe(
      withAdapterSpan(
        "events.presence.heroStats.load",
        "events.presence.drizzle",
      ),
    );

  return {
    get(guildId: string, eventId: string, heroNpcId: string) {
      const key = cache.getEventEntry(guildId, eventId, "hero-presence:v2", {
        heroNpcId,
      });

      return cache
        .getOrSet(key, HeroPresenceStatsResponse, () =>
          load(guildId, eventId, heroNpcId),
        )
        .pipe(Effect.withSpan("events.presence.heroStats"));
    },
  };
};

export type EventPresenceStats = ReturnType<typeof makeEventPresenceStats>;
