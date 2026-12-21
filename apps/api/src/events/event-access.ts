import { adapterOperation } from "@lootlog/instrumentation/operation";
import { eventHeroScope } from "#src/events/event-scope-query";
import {
  getEffectiveCapabilities,
  type AccessPolicy,
} from "@lootlog/domain/access-policy";
import { and, eq } from "drizzle-orm";
import { Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventHeroNpcTable,
  eventMapTable,
  eventTable,
} from "#src/database/drizzle/event.schema";
import type { roleTable } from "#src/database/drizzle/organization.schema";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import { canViewEventHero } from "@lootlog/domain/event-hero-visibility";

type Role = typeof roleTable.$inferSelect;

interface EventViewer {
  readonly guild: { id: string };
  readonly roles: readonly Role[];
  readonly accessPolicy: AccessPolicy;
}

export const makeEventAccess = (
  database: Pick<typeof ApiDatabase.Service, "select">,
) => {
  const query = adapterOperation("events.access.drizzle");

  const visible = (
    hero: { npcLvl: number | null },
    roles: readonly Role[],
    accessPolicy: AccessPolicy,
  ) => canViewEventHero(hero, roles, getEffectiveCapabilities(accessPolicy));

  const requireVisible = (viewer: EventViewer, message: string) =>
    Effect.flatMap(([hero]: readonly { npcLvl: number | null }[]) =>
      hero && visible(hero, viewer.roles, viewer.accessPolicy)
        ? Effect.void
        : Effect.fail(new ResourceNotFoundError(message)),
    );

  const scoped =
    <Failure>(
      lookup: (
        viewer: EventViewer,
        eventId: string,
        id: string,
      ) => Effect.Effect<void, Failure>,
    ) =>
    <Args extends unknown[], A, E>(
      run: (
        guild: EventViewer["guild"],
        eventId: string,
        id: string,
        ...args: Args
      ) => Effect.Effect<A, E>,
      span?: string,
    ) =>
    (viewer: EventViewer, eventId: string, id: string, ...args: Args) => {
      const operation = lookup(viewer, eventId, id).pipe(
        Effect.flatMap(() => run(viewer.guild, eventId, id, ...args)),
      );

      return span ? Effect.withSpan(operation, span) : operation;
    };

  const visibleMap = (viewer: EventViewer, eventId: string, mapId: string) =>
    query(
      "events.access.map",
      database
        .select({
          heroId: eventHeroNpcTable.id,
          npcLvl: eventHeroNpcTable.npcLvl,
        })
        .from(eventMapTable)
        .innerJoin(
          eventHeroNpcTable,
          eq(eventHeroNpcTable.id, eventMapTable.heroNpcId),
        )
        .innerJoin(eventTable, eq(eventTable.id, eventHeroNpcTable.eventId))
        .where(
          and(
            eq(eventMapTable.id, mapId),
            eq(eventHeroNpcTable.eventId, eventId),
            eq(eventTable.guildId, viewer.guild.id),
          ),
        )
        .limit(1),
    ).pipe(
      Effect.flatMap(([hero]) =>
        hero && visible(hero, viewer.roles, viewer.accessPolicy)
          ? Effect.succeed(hero)
          : Effect.fail(new ResourceNotFoundError("Map not found")),
      ),
    );

  return {
    isHeroVisible: visible,
    forHero: scoped((viewer, eventId: string, heroId: string) =>
      query(
        "events.access.hero",
        database
          .select({ npcLvl: eventHeroNpcTable.npcLvl })
          .from(eventHeroNpcTable)
          .innerJoin(eventTable, eq(eventTable.id, eventHeroNpcTable.eventId))
          .where(eventHeroScope(viewer.guild.id, eventId, heroId))
          .limit(1),
      ).pipe(requireVisible(viewer, "Hero not found")),
    ),

    visibleMap,
    forMap: scoped((viewer, eventId, id) =>
      visibleMap(viewer, eventId, id).pipe(Effect.asVoid),
    ),
  };
};

export type EventAccess = ReturnType<typeof makeEventAccess>;
