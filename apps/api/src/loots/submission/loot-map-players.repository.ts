import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { Effect } from "effect";
import { uniqBy } from "es-toolkit";
import type { MapPlayersSnapshot } from "@lootlog/protocol/loot-summary";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  lootMapPlayerTable,
  lootTable,
  guildLootRecordTable,
} from "#src/database/drizzle/loot.schema";
import { resolvePlayerSnapshots } from "#src/shared/margonem/player-snapshot.repository";
import { DependencyUnavailableError } from "@lootlog/protocol/http/errors";

export function mapPlayersToSnapshotInputs(
  world: string,
  players: MapPlayersSnapshot,
) {
  const uniquePlayers = uniqBy(
    players,
    ({ accountId, characterId }) => `${accountId}:${characterId}`,
  );

  return uniquePlayers.map((player) => ({
    ...player,
    world,
  }));
}

export const captureLootMapPlayers = Effect.fnUntraced(function* (
  transaction: Pick<
    typeof ApiDatabase.Service,
    "select" | "selectDistinct" | "insert" | "update"
  >,
  lootId: number,
  guildIds: readonly string[],
  players: MapPlayersSnapshot,
  now: Date,
) {
  if (guildIds.length === 0 || players.length === 0) return [];

  const records = yield* transaction
    .select({
      id: guildLootRecordTable.id,
      guildId: guildLootRecordTable.guildId,
    })
    .from(guildLootRecordTable)
    .where(
      and(
        eq(guildLootRecordTable.lootId, lootId),
        inArray(guildLootRecordTable.guildId, [...guildIds]),
        isNull(guildLootRecordTable.archivedAt),
      ),
    )
    .orderBy(asc(guildLootRecordTable.id))
    .for("update");

  if (records.length === 0) return [];

  const captured = yield* transaction
    .selectDistinct({ recordId: lootMapPlayerTable.organizationLootRecordId })
    .from(lootMapPlayerTable)
    .where(
      inArray(
        lootMapPlayerTable.organizationLootRecordId,
        records.map(({ id }) => id),
      ),
    );

  const capturedIds = new Set(captured.map(({ recordId }) => recordId));
  const missing = records.filter(({ id }) => !capturedIds.has(id));

  if (missing.length === 0) return [];

  const [loot] = yield* transaction
    .select({ world: lootTable.world })
    .from(lootTable)
    .where(eq(lootTable.id, lootId));

  if (!loot)
    return yield* new DependencyUnavailableError(
      "Failed to resolve loot world",
    );

  const inputs = mapPlayersToSnapshotInputs(loot.world, players);
  const snapshots = yield* resolvePlayerSnapshots(transaction, inputs);

  yield* transaction.insert(lootMapPlayerTable).values(
    missing.flatMap(({ id }) =>
      snapshots.map((snapshot, index) => ({
        organizationLootRecordId: id,
        playerSnapshotId: snapshot.id,
        lvl: inputs[index]?.lvl ?? null,
      })),
    ),
  );
  yield* transaction
    .update(guildLootRecordTable)
    .set({ updatedAt: now })
    .where(
      inArray(
        guildLootRecordTable.id,
        missing.map(({ id }) => id),
      ),
    );

  return missing.map(({ guildId }) => guildId);
});
