import { and, desc, eq, lt, sql } from "drizzle-orm";
import { Clock, Effect } from "effect";
import { PermissionDeniedError } from "@lootlog/protocol/http/errors";
import { Capability } from "@lootlog/schema/permissions";
import type {
  HeroSpotVisitsQuery,
  ReportHeroSpotVisitsRequest,
} from "#src/contracts/hero-runs/schemas";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { heroSpotVisitTable as visit } from "#src/database/drizzle/hero-run.schema";
import { memberTable } from "#src/database/drizzle/organization.schema";
import { worldMapTable } from "#src/database/drizzle/world-map.schema";
import { toHeroSightingsDataFailure } from "#src/hero-sightings/hero-sighting-errors";
import { presentMember } from "#src/hero-sightings/hero-sighting-query";
import { canRead, guildReader } from "#src/hero-sightings/hero-sighting-reader";
import { selectCharacterCatchingGuildIds } from "#src/members/character-catching-guilds";
import type { HeroSightingsGuildAccess } from "#src/hero-sightings/hero-sightings-data";

export const makeHeroSpotVisits = (database: typeof ApiDatabase.Service) => {
  const reportSpotVisits = Effect.fn("reportHeroSpotVisits")(function* (
    access: HeroSightingsGuildAccess,
    payload: ReportHeroSpotVisitsRequest,
  ) {
    const visitedAt = new Date(yield* Clock.currentTimeMillis);
    const { world, mapId, spots } = payload;

    const [catching, [map]] = yield* Effect.all(
      [
        selectCharacterCatchingGuildIds(database, access.discordId, payload),
        database
          .select({ data: worldMapTable.data })
          .from(worldMapTable)
          .where(eq(worldMapTable.mapId, mapId)),
      ],
      { concurrency: "unbounded" },
    );

    if (!catching.includes(access.guild.id))
      return yield* new PermissionDeniedError({
        code: "NOT_ON_CATCHING_WHITELIST",
      });

    if (!map) return;
    const reader = guildReader(access);
    const rows = new Map<string, typeof visit.$inferInsert>();

    for (const { heroName, x, y } of spots) {
      const spawn = map.data.spawns.find(
        ({ name, kind }) => name === heroName && kind === "HERO",
      );

      if (
        !spawn ||
        !canRead(reader, { hero: spawn }) ||
        !spawn.pos.some(([px, py]) => px === x && py === y)
      )
        continue;
      rows.set(`${x}:${y}:${heroName}`, {
        guildId: access.guild.id,
        world,
        mapId,
        mapName: map.data.name,
        heroName,
        heroLvl: spawn.lvl,
        x,
        y,
        memberId: access.member.id,
        visitedAt,
      });
    }

    if (!rows.size) return;

    const ordered = [...rows.values()].sort(
      (a, b) => a.x - b.x || a.y - b.y || a.heroName.localeCompare(b.heroName),
    );

    yield* database
      .insert(visit)
      .values(ordered)
      .onConflictDoUpdate({
        target: [
          visit.guildId,
          visit.world,
          visit.heroName,
          visit.mapId,
          visit.x,
          visit.y,
        ],
        set: {
          memberId: access.member.id,
          visitedAt,
          mapName: map.data.name,
          heroLvl: sql`excluded.${sql.identifier(visit.heroLvl.name)}`,
        },
        setWhere: lt(visit.visitedAt, visitedAt),
      });
  }, Effect.mapError(toHeroSightingsDataFailure));

  const getSpotVisits = Effect.fn("getHeroSpotVisits")(function* (
    access: HeroSightingsGuildAccess,
    query: HeroSpotVisitsQuery,
  ) {
    if (
      !access.accessPolicy.allows(Capability.LOOTLOG_ONLINE_PLAYERS_READ) ||
      !access.accessPolicy.allows(Capability.LOOTLOG_PRESENCE_LOCATION_READ)
    )
      return yield* new PermissionDeniedError({
        code: "INSUFFICIENT_PERMISSIONS",
      });

    const reader = guildReader(access);

    const rows = yield* database
      .select({ spot: visit, member: memberTable })
      .from(visit)
      .innerJoin(
        memberTable,
        and(
          eq(memberTable.id, visit.memberId),
          eq(memberTable.guildId, visit.guildId),
        ),
      )
      .where(
        and(
          eq(visit.guildId, access.guild.id),
          eq(visit.world, query.world),
          query.heroName ? eq(visit.heroName, query.heroName) : undefined,
        ),
      )
      .orderBy(
        desc(visit.visitedAt),
        visit.mapId,
        visit.heroName,
        visit.x,
        visit.y,
      );

    return rows.flatMap(({ spot, member }) => {
      if (!canRead(reader, { hero: { lvl: spot.heroLvl } })) return [];

      const { world, heroName, heroLvl, mapId, mapName, x, y, visitedAt } =
        spot;

      return [
        {
          world,
          heroName,
          heroLvl,
          mapId,
          mapName,
          x,
          y,
          visitedAt: visitedAt.toISOString(),
          member: presentMember(member),
        },
      ];
    });
  }, Effect.mapError(toHeroSightingsDataFailure));

  return { reportSpotVisits, getSpotVisits };
};
