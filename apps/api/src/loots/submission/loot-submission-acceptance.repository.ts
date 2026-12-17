import type { LootAcceptanceConfig } from "@lootlog/domain/loot-acceptance";
import {
  captureLootMapPlayers,
  mapPlayersToSnapshotInputs,
} from "./loot-map-players.repository.js";
import {
  resolveItemSnapshotIds,
  resolveNpcSnapshots,
} from "./loot-snapshot.repository.js";
import { resolvePlayerSnapshots } from "#src/shared/margonem/player-snapshot.repository";
import type { MapPlayersSnapshot } from "@lootlog/protocol/loot-summary";
import {
  selectAccessibleGuilds,
  selectActiveGuildMembers,
} from "#src/members/member-access-query";
import { DependencyUnavailableError } from "@lootlog/protocol/http/errors";
import { and, desc, eq, inArray, isNull, ne, or } from "drizzle-orm";
import { Clock, Effect } from "effect";
import { zip } from "es-toolkit";
import { lootPublicationOutboxTable } from "#src/database/drizzle/loot-publication-outbox.schema";
import type { LootPublication } from "./loot-publication-outbox.js";
import type { ApiDatabase } from "#src/database/drizzle/database";
import type { guildTable } from "#src/database/drizzle/organization.schema";
import {
  lootItemTable,
  lootlogConfigNpcTable,
  lootlogConfigTable,
  lootNpcTable,
  lootPlayerTable,
  lootSubmissionTable,
  lootTable,
  npcSnapshotTable,
  organizationLootRecordTable,
} from "#src/database/drizzle/loot.schema";
import { userCharactersLootlogSettingsTable } from "#src/database/drizzle/user.schema";
import { organizationLootRecordFactsOf } from "#src/loots/loot-record-facts";
import type { Capability } from "@lootlog/schema/permissions";
import type { NpcIdentityNamespace } from "@lootlog/schema/npc-identity";
import {
  NpcTypeEnum as NpcTypeValue,
  type NpcTypeEnum as NpcType,
} from "@lootlog/schema/npc-type";
import type { ItemRarityEnum as ItemRarity } from "@lootlog/schema/item-rarity";
import type {
  LootShareSourceEnum as LootShareSource,
  LootSourceEnum as LootSource,
  ProfessionEnum as Profession,
} from "@lootlog/schema/loot";
import type { GameVersion } from "@lootlog/schema/game-version";

export type AcceptedNpcSnapshot = typeof npcSnapshotTable.$inferSelect;

type PersistedLootSubmission = {
  guildId: string;
  memberId: number;
};

export type NewLootPersistence = {
  mapPlayersSnapshot: MapPlayersSnapshot | null;
  uniqueId: string;
  world: string;
  gameVersion: GameVersion;
  source: LootSource;
  location: string;
  lootShare: Record<string, string[]>;
  lootShareSource: LootShareSource;
  items: Array<{
    itemId: number;
    gameVersion: GameVersion;
    statsHash: string;
    snapshotHash: string;
    name: string;
    icon: string;
    lvl: number;
    rarity: ItemRarity | undefined;
    itemType: string | undefined;
    statRaw: string;
    statsSnapshot: Record<string, string>;
    hid: string;
    instanceStat: string | null;
  }>;
  players: Array<{
    world: string;
    accountId: number;
    characterId: number;
    name: string;
    prof: Profession | null;
    icon: string;
    lvl: number;
  }>;
  npcs: Array<{
    npcId: number;
    identityNamespace: NpcIdentityNamespace;
    runtimeNpcId: number | null;
    name: string;
    type: NpcType;
    lvl: number;
    icon: string;
    wt: number;
    margonemType: number;
    prof: Profession | null;
  }>;
  submissions: PersistedLootSubmission[];
};

export interface LootSubmissionAcceptancePersistence {
  readonly findGuildsForPermissions: (
    discordId: string,
    permissions: Capability[],
  ) => Effect.Effect<Array<typeof guildTable.$inferSelect>, unknown>;
  readonly findCharacterConfig: (
    userId: string,
    accountId: string,
    characterId: string,
  ) => Effect.Effect<
    typeof userCharactersLootlogSettingsTable.$inferSelect | null,
    unknown
  >;
  readonly findLootlogConfigs: (
    guildIds: string[],
    npcType: NpcType,
  ) => Effect.Effect<Array<LootAcceptanceConfig & { id: string }>, unknown>;
  readonly hasAmbiguousNpcVariant: (
    name: string,
  ) => Effect.Effect<boolean, unknown>;
  readonly findLootIdByUniqueId: (
    uniqueId: string,
  ) => Effect.Effect<number | null, unknown>;
  readonly findMembers: (
    discordId: string,
    guildIds: string[],
  ) => Effect.Effect<Array<{ id: number; guildId: string }>, unknown>;
  readonly findExistingRecords: (
    lootId: number,
    guildIds: string[],
  ) => Effect.Effect<
    Array<{
      guildId: string;
      archivedAt: Date | null;
      submissions: Array<{ memberId: number }>;
    }>,
    unknown
  >;
  readonly appendSubmissions: (
    lootId: number,
    submissions: PersistedLootSubmission[],
    publications: (
      organizationIds: string[],
      npcs: AcceptedNpcSnapshot[],
    ) => LootPublication[],
    mapPlayersSnapshot?: { guildIds: string[]; players: MapPlayersSnapshot },
  ) => Effect.Effect<
    Array<{ id: number; guildId: string; archivedAt: Date | null }>,
    unknown
  >;
  readonly createNewLoot: (
    data: NewLootPersistence,
    publications: (
      lootId: number,
      npcs: AcceptedNpcSnapshot[],
    ) => LootPublication[],
  ) => Effect.Effect<number, unknown>;
}

const toLootSubmissionRows = (
  records: Array<
    Pick<typeof organizationLootRecordTable.$inferSelect, "id" | "guildId">
  >,
  submissions: PersistedLootSubmission[],
  now: Date,
) => {
  const recordIdByGuildId = new Map(
    records.map((record) => [record.guildId, record.id]),
  );

  return submissions.map((submission) => {
    const organizationLootRecordId = recordIdByGuildId.get(submission.guildId);

    if (organizationLootRecordId === undefined) {
      throw new DependencyUnavailableError(
        "Failed to resolve Organization Loot record",
      );
    }

    return {
      organizationLootRecordId,
      memberId: submission.memberId,
      updatedAt: now,
    };
  });
};

const readLootFacts = (
  transaction: Pick<typeof ApiDatabase.Service, "select">,
  lootId: number,
) =>
  transaction
    .select({ world: lootTable.world, createdAt: lootTable.createdAt })
    .from(lootTable)
    .where(eq(lootTable.id, lootId))
    .limit(1)
    .pipe(
      Effect.flatMap((rows) => {
        const facts = rows[0];

        return facts
          ? Effect.succeed(facts)
          : Effect.fail(
              new DependencyUnavailableError("Failed to resolve loot facts"),
            );
      }),
    );

export const makeLootSubmissionAcceptancePersistence = (
  database: typeof ApiDatabase.Service,
): LootSubmissionAcceptancePersistence => ({
  findGuildsForPermissions: (discordId, permissions) =>
    selectAccessibleGuilds(database, discordId, permissions).pipe(
      Effect.map((rows) => rows.map(({ guild }) => guild)),
    ),

  findCharacterConfig: (userId, accountId, characterId) =>
    database
      .select()
      .from(userCharactersLootlogSettingsTable)
      .where(
        and(
          eq(userCharactersLootlogSettingsTable.userId, userId),
          eq(userCharactersLootlogSettingsTable.accountId, accountId),
          eq(userCharactersLootlogSettingsTable.characterId, characterId),
        ),
      )
      .orderBy(desc(userCharactersLootlogSettingsTable.createdAt))
      .limit(1)
      .pipe(Effect.map((rows) => rows[0] ?? null)),

  findLootlogConfigs: (guildIds, npcType) => {
    if (guildIds.length === 0) return Effect.succeed([]);

    return database
      .select({
        id: lootlogConfigTable.id,
        allowedRarities: lootlogConfigNpcTable.allowedRarities,
      })
      .from(lootlogConfigTable)
      .leftJoin(
        lootlogConfigNpcTable,
        and(
          eq(lootlogConfigNpcTable.lootlogConfigId, lootlogConfigTable.id),
          eq(lootlogConfigNpcTable.npcType, npcType),
        ),
      )
      .where(inArray(lootlogConfigTable.id, guildIds))
      .pipe(
        Effect.map((rows) =>
          Array.from(
            Map.groupBy(rows, (row) => row.id),
            ([id, rules]) => ({
              id,
              npcs: rules.flatMap(({ allowedRarities }) =>
                allowedRarities === null ? [] : [{ npcType, allowedRarities }],
              ),
            }),
          ),
        ),
      );
  },

  hasAmbiguousNpcVariant: (name) =>
    database
      .select({ id: npcSnapshotTable.id })
      .from(npcSnapshotTable)
      .where(
        and(
          eq(npcSnapshotTable.name, name),
          or(
            ne(npcSnapshotTable.type, NpcTypeValue.COLOSSUS),
            isNull(npcSnapshotTable.type),
          ),
        ),
      )
      .limit(1)
      .pipe(Effect.map((rows) => rows.length > 0)),

  findLootIdByUniqueId: (uniqueId) =>
    database
      .select({ id: lootTable.id })
      .from(lootTable)
      .where(eq(lootTable.uniqueId, uniqueId))
      .limit(1)
      .pipe(Effect.map((rows) => rows[0]?.id ?? null)),

  findMembers: (discordId, guildIds) =>
    selectActiveGuildMembers(database, discordId, guildIds),

  findExistingRecords: (lootId, guildIds) => {
    if (guildIds.length === 0) return Effect.succeed([]);

    return Effect.all(
      {
        records: database
          .select({
            id: organizationLootRecordTable.id,
            guildId: organizationLootRecordTable.guildId,
            archivedAt: organizationLootRecordTable.archivedAt,
          })
          .from(organizationLootRecordTable)
          .where(
            and(
              eq(organizationLootRecordTable.lootId, lootId),
              inArray(organizationLootRecordTable.guildId, guildIds),
            ),
          ),
        submissions: database
          .select({
            organizationLootRecordId:
              lootSubmissionTable.organizationLootRecordId,
            memberId: lootSubmissionTable.memberId,
          })
          .from(lootSubmissionTable)
          .innerJoin(
            organizationLootRecordTable,
            eq(
              organizationLootRecordTable.id,
              lootSubmissionTable.organizationLootRecordId,
            ),
          )
          .where(
            and(
              eq(organizationLootRecordTable.lootId, lootId),
              inArray(organizationLootRecordTable.guildId, guildIds),
            ),
          ),
      },
      { concurrency: "unbounded" },
    ).pipe(
      Effect.map(({ records, submissions }) => {
        const submissionsByRecordId = Map.groupBy(
          submissions,
          ({ organizationLootRecordId }) => organizationLootRecordId,
        );

        return records.map((record) => ({
          guildId: record.guildId,
          archivedAt: record.archivedAt,
          submissions: (submissionsByRecordId.get(record.id) ?? []).map(
            ({ memberId }) => ({ memberId }),
          ),
        }));
      }),
    );
  },

  appendSubmissions: (
    lootId,
    submissions,
    publications,
    mapPlayersSnapshot,
  ) => {
    const guildIds = [
      ...new Set(submissions.map(({ guildId }) => guildId)),
    ].sort();

    return database.transaction((transaction) =>
      Effect.gen(function* () {
        const now = new Date(yield* Clock.currentTimeMillis);

        if (guildIds.length > 0) {
          const facts = yield* readLootFacts(transaction, lootId);

          yield* transaction
            .insert(organizationLootRecordTable)
            .values(
              guildIds.map((guildId) => ({
                guildId,
                lootId,
                lootWorld: facts.world,
                lootCreatedAt: facts.createdAt,
                ...organizationLootRecordFactsOf(lootId),
                updatedAt: now,
              })),
            )
            .onConflictDoNothing({
              target: [
                organizationLootRecordTable.guildId,
                organizationLootRecordTable.lootId,
              ],
            });
        }

        const records =
          guildIds.length === 0
            ? []
            : yield* transaction
                .select({
                  id: organizationLootRecordTable.id,
                  guildId: organizationLootRecordTable.guildId,
                  archivedAt: organizationLootRecordTable.archivedAt,
                })
                .from(organizationLootRecordTable)
                .where(
                  and(
                    eq(organizationLootRecordTable.lootId, lootId),
                    inArray(organizationLootRecordTable.guildId, guildIds),
                  ),
                );

        const snapshotGuildIds = mapPlayersSnapshot
          ? yield* captureLootMapPlayers(
              transaction,
              lootId,
              mapPlayersSnapshot.guildIds,
              mapPlayersSnapshot.players,
              now,
            )
          : [];

        const rows = toLootSubmissionRows(records, submissions, now);

        if (rows.length > 0) {
          yield* transaction
            .insert(lootSubmissionTable)
            .values(rows)
            .onConflictDoNothing({
              target: [
                lootSubmissionTable.organizationLootRecordId,
                lootSubmissionTable.memberId,
              ],
            });
        }

        const acceptedNpcs = yield* transaction
          .select({ npc: npcSnapshotTable })
          .from(lootNpcTable)
          .innerJoin(
            npcSnapshotTable,
            eq(npcSnapshotTable.id, lootNpcTable.npcSnapshotId),
          )
          .where(eq(lootNpcTable.lootId, lootId))
          .orderBy(lootNpcTable.id);

        const intents = publications(
          [
            ...new Set([
              ...records
                .filter((record) => record.archivedAt === null)
                .map((record) => record.guildId),
              ...snapshotGuildIds,
            ]),
          ],
          acceptedNpcs.map(({ npc }) => npc),
        );

        if (intents.length > 0) {
          yield* transaction
            .insert(lootPublicationOutboxTable)
            .values(intents.map((intent) => ({ ...intent, lootId })));
        }

        return records;
      }),
    );
  },

  createNewLoot: (data, publications) =>
    database.transaction((transaction) =>
      Effect.gen(function* () {
        const now = new Date(yield* Clock.currentTimeMillis);

        const createdLoots = yield* transaction
          .insert(lootTable)
          .values({
            uniqueId: data.uniqueId,
            world: data.world,
            gameVersion: data.gameVersion,
            source: data.source,
            location: data.location,
            lootShare: data.lootShare,
            lootShareSource: data.lootShareSource,
            updatedAt: now,
          })
          .returning({
            id: lootTable.id,
            world: lootTable.world,
            createdAt: lootTable.createdAt,
          });

        const loot = createdLoots[0];

        if (!loot) {
          return yield* new DependencyUnavailableError("Failed to create loot");
        }

        const itemSnapshotIds = yield* resolveItemSnapshotIds(
          transaction,
          data.items.map(
            ({ hid: _hid, instanceStat: _instanceStat, ...item }) => item,
          ),
        );

        if (itemSnapshotIds.length > 0) {
          yield* transaction.insert(lootItemTable).values(
            zip(data.items, itemSnapshotIds).map(([item, itemSnapshotId]) => ({
              lootId: loot.id,
              itemSnapshotId,
              hid: item.hid,
              instanceStat: item.instanceStat,
            })),
          );
        }

        const resolvedSnapshots = yield* resolvePlayerSnapshots(transaction, [
          ...data.players,
          ...mapPlayersToSnapshotInputs(
            data.world,
            data.mapPlayersSnapshot ?? [],
          ),
        ]);

        const playerSnapshots = resolvedSnapshots.slice(0, data.players.length);

        if (playerSnapshots.length > 0) {
          yield* transaction.insert(lootPlayerTable).values(
            playerSnapshots.map((snapshot, index) => ({
              lootId: loot.id,
              playerSnapshotId: snapshot.id,
              lootCreatedAt: loot.createdAt,
              lvl: data.players[index]?.lvl,
            })),
          );
        }

        const acceptedNpcs = yield* resolveNpcSnapshots(
          transaction,
          data.gameVersion,
          data.npcs.map(({ runtimeNpcId: _runtimeNpcId, ...npc }) => npc),
        );

        if (acceptedNpcs.length > 0) {
          yield* transaction.insert(lootNpcTable).values(
            zip(acceptedNpcs, data.npcs).map(([snapshot, npc]) => ({
              lootId: loot.id,
              npcSnapshotId: snapshot.id,
              runtimeNpcId: npc.runtimeNpcId,
            })),
          );
        }

        const records = yield* transaction
          .insert(organizationLootRecordTable)
          .values(
            data.submissions.map(({ guildId }) => ({
              guildId,
              lootId: loot.id,
              lootWorld: loot.world,
              lootCreatedAt: loot.createdAt,
              ...organizationLootRecordFactsOf(loot.id),
              updatedAt: now,
            })),
          )
          .returning({
            id: organizationLootRecordTable.id,
            guildId: organizationLootRecordTable.guildId,
          });

        if (data.mapPlayersSnapshot) {
          yield* captureLootMapPlayers(
            transaction,
            loot.id,
            records.map(({ guildId }) => guildId),
            data.mapPlayersSnapshot,
            now,
          );
        }

        yield* transaction
          .insert(lootSubmissionTable)
          .values(toLootSubmissionRows(records, data.submissions, now));
        const intents = publications(loot.id, acceptedNpcs);

        if (intents.length > 0) {
          yield* transaction
            .insert(lootPublicationOutboxTable)
            .values(intents.map((intent) => ({ ...intent, lootId: loot.id })));
        }

        return loot.id;
      }),
    ),
});
