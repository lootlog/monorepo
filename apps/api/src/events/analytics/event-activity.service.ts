import { Effect, Schema } from "effect";
import { DateTimeString } from "@lootlog/schema/http-scalars";
import {
  InvalidRequestError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";
import {
  AccessRequirement,
  getEffectiveCapabilities,
} from "@lootlog/domain/access-policy";
import { filterHeroesByLevel } from "@lootlog/domain/event-hero-visibility";
import { buildLootVisibilityCacheScope } from "#src/loots/loot-visibility-cache";
import { decodePageCursor, toPage } from "#src/shared/keyset-page";
import type { AuthorizedEventCaller } from "#src/http-api/handlers/events/events-authorization";
import type { EventReadCache } from "../catalog/event-read-cache.service.js";
import type { EventAnalyticsStore } from "./event-analytics.repository.js";
import { aggregateActivity } from "./event-activity.aggregates.js";
import {
  activityBatchSize,
  type makeEventActivityStore,
} from "./event-activity.repository.js";
import {
  EventActivityReport,
  type ActivityQuery,
  type WindowHistoryQuery,
} from "./event-activity.schema.js";

type Caller = Pick<AuthorizedEventCaller, "guild" | "roles" | "accessPolicy">;

const WindowCursor = Schema.Struct({
  openedAt: DateTimeString,
  id: Schema.NonEmptyString,
});

export function makeActivityReport(
  repository: EventAnalyticsStore,
  activity: ReturnType<typeof makeEventActivityStore>,
  cache: Pick<EventReadCache, "getOrSet" | "getEventEntry">,
) {
  const resolve = Effect.fnUntraced(function* (
    caller: Caller,
    eventId: string,
    query: typeof ActivityQuery.Type,
  ) {
    if (
      query.from &&
      query.to &&
      Date.parse(query.from) >= Date.parse(query.to)
    )
      return yield* new InvalidRequestError("Invalid report period");
    const event = yield* repository.findEvent(caller.guild.id, eventId);

    if (!event) return yield* new ResourceNotFoundError("Event not found");

    const heroes = filterHeroesByLevel(
      event.heroNpcs,
      caller.roles,
      getEffectiveCapabilities(caller.accessPolicy),
    ).filter((hero) => !query.heroId || hero.id === query.heroId);

    if (query.heroId && !heroes.length)
      return yield* new ResourceNotFoundError("Hero not found");

    return heroes;
  });

  return {
    getEventActivityReport(
      caller: Caller,
      eventId: string,
      query: typeof ActivityQuery.Type,
    ) {
      const guildId = caller.guild.id;

      const scope = buildLootVisibilityCacheScope(
        getEffectiveCapabilities(caller.accessPolicy),
        caller.roles,
      );

      return cache.getOrSet(
        cache.getEventEntry(guildId, eventId, "activity", {
          ...scope,
          ...query,
        }),
        EventActivityReport,
        () =>
          Effect.gen(function* () {
            const heroes = yield* resolve(caller, eventId, query);
            const ids = heroes.map((hero) => hero.id);

            const [outstanding, reliefs] = yield* Effect.all(
              [
                activity.outstanding(ids, query),
                activity.reliefs(guildId, ids, query),
              ],
              { concurrency: 2 },
            );

            const report = aggregateActivity(heroes, outstanding, reliefs);
            let after: { id: string; killedAt: Date } | undefined;

            while (true) {
              const batch = yield* activity.settled(ids, query, after);
              const last = batch.at(-1);

              if (!last) break;

              const participants = yield* activity.participants(
                guildId,
                batch.map((row) => row.id),
              );

              report.add(batch, participants);

              if (batch.length < activityBatchSize) break;
              after = { id: last.id, killedAt: last.at };
            }

            return report.finish();
          }),
      );
    },
    listEventWindowHistory: Effect.fn("listEventWindowHistory")(function* (
      caller: Caller,
      eventId: string,
      query: typeof WindowHistoryQuery.Type,
    ) {
      const heroes = yield* resolve(caller, eventId, query);
      const names = new Map(heroes.map((hero) => [hero.id, hero.npcName]));

      const before = query.cursor
        ? yield* decodePageCursor(WindowCursor, query.cursor)
        : undefined;

      const limit = query.limit ?? 25;

      const rows = yield* activity.history(
        [...names.keys()],
        query,
        limit,
        before,
      );

      const showReason =
        caller.accessPolicy.allowsAny(AccessRequirement.SETTLE_EVENT_WINDOWS) ||
        caller.accessPolicy.allowsAny(AccessRequirement.MANAGE_EVENT_WINDOWS);

      const items = rows.flatMap((row) => {
        if (row.outcome !== "CANCELLED" && row.outcome !== "REVIEW") return [];

        return [
          {
            id: row.id,
            heroId: row.heroId,
            name: names.get(row.heroId) ?? "",
            openedAt: row.openedAt.toISOString(),
            minSpawnTime: row.minSpawnTime.toISOString(),
            maxSpawnTime: row.maxSpawnTime.toISOString(),
            closedAt: row.closedAt?.toISOString() ?? null,
            outcome: row.outcome,
            ...(showReason && row.reason && { reason: row.reason }),
          },
        ];
      });

      return toPage(items, limit, WindowCursor, (row) => ({
        id: row.id,
        openedAt: row.openedAt,
      }));
    }),
  };
}
