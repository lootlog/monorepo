import {
  memberDisplayRolesQuery,
  displayRolesByMember,
} from "#src/members/member-display-role";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  eventMapLocationTable,
  eventMapTable,
  eventMapToMemberTable,
} from "#src/database/drizzle/event.schema";
import { memberTable } from "#src/database/drizzle/organization.schema";

type EventMapRow = typeof eventMapTable.$inferSelect;

type EventMapLocationRow = typeof eventMapLocationTable.$inferSelect;

export const makeEventMapRead = <Failure>(
  database: typeof ApiDatabase.Service,
  query: <A, E>(
    operation: string,
    effect: Effect.Effect<A, E>,
  ) => Effect.Effect<A, Failure>,
) => {
  const hydrateMaps = Effect.fnUntraced(function* (
    maps: ReadonlyArray<EventMapRow>,
  ) {
    if (maps.length === 0) return [];

    const assignments = yield* query(
      "events.catalog.mapAssignments",
      database
        .select({
          mapId: eventMapToMemberTable.A,
          reliefId: eventMapToMemberTable.reliefId,
          reliefTo: eventMapToMemberTable.reliefTo,
          expiresAt: eventMapToMemberTable.reliefExpiresAt,
          member: {
            id: memberTable.id,
            reconfirmBy: eventMapToMemberTable.reconfirmBy,
            name: memberTable.name,
            avatar: memberTable.avatar,
            userId: memberTable.userId,
          },
        })
        .from(eventMapToMemberTable)
        .innerJoin(memberTable, eq(memberTable.id, eventMapToMemberTable.B))
        .where(
          and(
            inArray(
              eventMapToMemberTable.A,
              maps.map(({ id }) => id),
            ),
            eq(memberTable.active, true),
          ),
        )
        .orderBy(asc(eventMapToMemberTable.A), asc(eventMapToMemberTable.B)),
    );

    const memberIds = [...new Set(assignments.map(({ member }) => member.id))];

    const roles =
      memberIds.length === 0
        ? []
        : yield* query(
            "events.catalog.memberRoles",
            memberDisplayRolesQuery(database, memberIds),
          );

    const rolesByMember = displayRolesByMember(roles);
    const assignmentsByMap = Map.groupBy(assignments, ({ mapId }) => mapId);

    return maps.map((map) => ({
      ...map,
      reliefRequests: (assignmentsByMap.get(map.id) ?? []).flatMap(
        ({ member, reliefId, reliefTo, expiresAt }) =>
          reliefId && expiresAt && expiresAt.getTime() > Date.now()
            ? [
                {
                  id: reliefId,
                  memberId: member.id,
                  toMemberId: reliefTo,
                  expiresAt: expiresAt.toISOString(),
                },
              ]
            : [],
      ),
      assignedMembers: (assignmentsByMap.get(map.id) ?? []).map(
        ({ member: { reconfirmBy, ...member } }) => ({
          ...member,
          ...(reconfirmBy && { reconfirmBy: reconfirmBy.toISOString() }),
          roles: rolesByMember.get(member.id) ?? [],
        }),
      ),
    }));
  });

  const heroMaps = (heroIds: ReadonlyArray<string>, locationId?: string) =>
    heroIds.length === 0
      ? Effect.succeed([])
      : query(
          "events.catalog.maps",
          database
            .select()
            .from(eventMapTable)
            .where(
              and(
                isNull(eventMapTable.retiredAt),
                inArray(eventMapTable.heroNpcId, heroIds),
                locationId
                  ? eq(eventMapTable.locationId, locationId)
                  : undefined,
              ),
            )
            .orderBy(asc(eventMapTable.mapId)),
        ).pipe(Effect.flatMap(hydrateMaps));

  const heroMapLayouts = (heroIds: ReadonlyArray<string>) =>
    Effect.all(
      {
        locations:
          heroIds.length === 0
            ? Effect.succeed<EventMapLocationRow[]>([])
            : query(
                "events.catalog.locations",
                database
                  .select()
                  .from(eventMapLocationTable)
                  .where(inArray(eventMapLocationTable.heroNpcId, heroIds))
                  .orderBy(asc(eventMapLocationTable.order)),
              ),
        maps: heroMaps(heroIds),
      },
      { concurrency: "unbounded" },
    ).pipe(
      Effect.map(({ locations, maps }) => {
        const locationsByHero = Map.groupBy(
          locations,
          ({ heroNpcId }) => heroNpcId,
        );

        const mapsByHero = Map.groupBy(maps, ({ heroNpcId }) => heroNpcId);

        return (heroId: string) => {
          const ownMaps = Map.groupBy(
            mapsByHero.get(heroId) ?? [],
            (map) => map.locationId,
          );

          return {
            locations: (locationsByHero.get(heroId) ?? []).map((location) => ({
              ...location,
              maps: ownMaps.get(location.id) ?? [],
            })),
            maps: ownMaps.get(null) ?? [],
          };
        };
      }),
    );

  return { hydrateMaps, heroMaps, heroMapLayouts };
};
