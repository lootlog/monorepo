import type { RedisService } from "#src/redis/redis.service";
import { Effect } from "effect";
import { sql, or, inArray } from "drizzle-orm";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import { worldMapTable } from "#src/database/drizzle/world-map.schema";
import type {
  GameMapsResponse,
  WorldMapObservation,
  WorldAtlasArea,
} from "#src/contracts/maps/schemas";
import { PublicSystemOperationError } from "#src/http-api/access/public-system.access";

const failure = (cause: unknown) => new PublicSystemOperationError({ cause });

const fingerprint = (data: WorldMapObservation | [string, string]) =>
  new Bun.CryptoHasher("sha256").update(JSON.stringify(data)).digest("hex");

type ConfirmationStore = Pick<RedisService, "setNxGet" | "set">;

const voteTTL = 7 * 86400;

function validMap(map: WorldMapObservation, maps: GameMapsResponse) {
  if (!maps.some(({ id, name }) => id === map.mapId && name === map.name))
    return false;
  const exits = new Set<string>();

  for (const g of map.gateways) {
    const key = [g.id, g.x, g.y].join(",");

    if (
      g.x >= map.width ||
      g.y >= map.height ||
      g.id === map.mapId ||
      exits.has(key)
    )
      return false;
    exits.add(key);
  }

  const spawns = new Set<string>();

  for (const spawn of map.spawns) {
    const key = JSON.stringify([spawn.kind, spawn.name, spawn.lvl]);

    if (spawns.has(key) || !spawn.pos.length) return false;
    spawns.add(key);
    const seen = new Set<number>();

    for (const [x, y] of spawn.pos) {
      if (
        x === undefined ||
        y === undefined ||
        x >= map.width ||
        y >= map.height ||
        seen.has(y * map.width + x)
      )
        return false;
      seen.add(y * map.width + x);
    }
  }

  return true;
}

export const makeWorldMap = (
  db: ApiDatabaseValue,
  known: Effect.Effect<GameMapsResponse, PublicSystemOperationError>,
  store: ConfirmationStore,
) => ({
  atlas: db
    .select({
      data: sql<WorldAtlasArea>`${worldMapTable.data} - 'file' - 'spawns'`,
    })
    .from(worldMapTable)
    .orderBy(worldMapTable.mapId)
    .pipe(
      Effect.mapBoth({
        onSuccess: (rows) => rows.map((row) => row.data),
        onFailure: failure,
      }),
    ),
  read: ({ npcName, ids }: { npcName?: string; ids?: string }) =>
    db
      .select({ data: worldMapTable.data })
      .from(worldMapTable)
      .where(
        or(
          ids
            ? inArray(worldMapTable.mapId, ids.split(",").map(Number))
            : undefined,
          npcName
            ? sql`${worldMapTable.data}->'spawns' @> ${JSON.stringify([{ name: npcName }])}::jsonb`
            : sql`false`,
        ),
      )
      .orderBy(worldMapTable.mapId)
      .pipe(
        Effect.mapBoth({
          onSuccess: (rows) =>
            rows.map(({ data }) => ({ ...data, revision: fingerprint(data) })),
          onFailure: failure,
        }),
      ),
  report: Effect.fn("maps.report")(function* (
    map: WorldMapObservation,
    userId: string,
  ) {
    if (!validMap(map, yield* known)) return;

    const key =
      "maps:vote:v1:" +
      map.mapId +
      ":" +
      Number(map.spawns.length > 0) +
      Number(map.gateways.length > 0);

    const digest = fingerprint(map);
    const vote = digest + ":" + fingerprint([digest, userId]);

    const previous = yield* store
      .setNxGet(key, vote, voteTTL)
      .pipe(Effect.mapError(failure));

    if (!previous || previous === vote || previous === digest) return;

    if (!previous.startsWith(digest + ":")) {
      yield* store.set(key, vote, voteTTL).pipe(Effect.mapError(failure));

      return;
    }

    const data = sql`excluded.data || jsonb_build_object('spawns',case when excluded.data->'spawns'='[]'::jsonb then ${worldMapTable.data}->'spawns' else excluded.data->'spawns' end,'gateways',case when excluded.data->'gateways'='[]'::jsonb then ${worldMapTable.data}->'gateways' else excluded.data->'gateways' end)`;
    yield* db
      .insert(worldMapTable)
      .values({ mapId: map.mapId, data: map })
      .onConflictDoUpdate({
        target: worldMapTable.mapId,
        set: { data },
        setWhere: sql`${worldMapTable.data} is distinct from (${data})`,
      })
      .pipe(Effect.mapError(failure));
    yield* store.set(key, digest, voteTTL).pipe(Effect.mapError(failure));
  }),
});
