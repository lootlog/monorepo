import { eq } from "drizzle-orm";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import { eventMapTable } from "#src/database/drizzle/event.schema";
import { clipToWindow } from "./tracking-window.js";

export function findMembershipMaps(
  database: Pick<ApiDatabaseValue, "select">,
  heroNpcId: string,
) {
  return database
    .select({
      id: eventMapTable.id,
      createdAt: eventMapTable.createdAt,
      retiredAt: eventMapTable.retiredAt,
      mapName: eventMapTable.mapName,
      mapId: eventMapTable.mapId,
    })
    .from(eventMapTable)
    .where(eq(eventMapTable.heroNpcId, heroNpcId));
}

type MemberMap = {
  id: string;
  mapName: string;
  createdAt: Date;
  retiredAt: Date | null;
};

export function mapMembership<T extends MemberMap>(
  maps: T[],
  start: Date,
  end: Date,
) {
  const active = maps.filter(
    (map) => map.createdAt < end && (!map.retiredAt || map.retiredAt > start),
  );

  const byId = new Map(active.map((map) => [map.id, map]));

  const clip = (id: string, from: Date, until: Date | null) => {
    const map = byId.get(id);

    if (!map) return;
    const lower = from < map.createdAt ? map.createdAt : from;

    const upper =
      map.retiredAt && (!until || until > map.retiredAt)
        ? map.retiredAt
        : until;

    if (upper && upper <= lower) return;

    return { lower, upper };
  };

  return {
    maps: active,
    bounds: (map: MemberMap) =>
      clipToWindow({
        start: map.createdAt,
        end: map.retiredAt,
        windowStart: start,
        windowEnd: end,
      }),
    assignments: <
      A extends { mapId: string; assignedAt: Date; unassignedAt: Date | null },
    >(
      rows: A[],
    ) =>
      rows.flatMap((row) => {
        const span = clip(row.mapId, row.assignedAt, row.unassignedAt);

        return span
          ? [{ ...row, assignedAt: span.lower, unassignedAt: span.upper }]
          : [];
      }),
    observations: <
      A extends { mapId: string; startedAt: Date; endedAt: Date | null },
    >(
      rows: A[],
    ) =>
      rows.flatMap((row) => {
        const span = clip(row.mapId, row.startedAt, row.endedAt);

        return span
          ? [{ ...row, startedAt: span.lower, endedAt: span.upper }]
          : [];
      }),
  };
}
