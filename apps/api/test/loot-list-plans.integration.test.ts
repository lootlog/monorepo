import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { sql } from "drizzle-orm";
import { Effect, ManagedRuntime, Schema } from "effect";
import { Capability } from "@lootlog/schema/permissions";
import { ApiDatabase, ApiDatabaseLive } from "#src/database/drizzle/database";
import {
  itemSnapshotTable,
  lootItemTable,
  lootPlayerTable,
  lootTable,
  organizationLootRecordTable,
  playerSnapshotTable,
} from "#src/database/drizzle/loot.schema";
import { guildTable } from "#src/database/drizzle/organization.schema";
import { makeLootQueryPersistence } from "#src/loots/query/loot-query.repository";
import { requireIsolatedTestDatabase } from "./isolated-test-database.js";

const LARGE_ORGANIZATION_LOOTS = 4000;

const SMALL_ORGANIZATIONS = 2000;

const REGULAR_PLAYERS = 40;

const RARE_PLAYERS = 8;

const STORED_SNAPSHOTS = 2000;

const SAMPLED_DISTINCT_LOOTS = 200;

const PAGE_SIZE = 21;

const largeOrganization = "large-organization";

const runtime = ManagedRuntime.make(ApiDatabaseLive);

beforeAll(async () => {
  requireIsolatedTestDatabase();
  await runtime.context();
});

afterAll(() => runtime.dispose());

const decodeRowsRead = Schema.decodeUnknownSync(
  Schema.Struct({
    rows: Schema.NonEmptyArray(
      Schema.Struct({ rowsRead: Schema.FiniteFromString }),
    ),
  }),
);

const rollback = new Error("Rollback loot list fixture");

type Transaction = Parameters<
  Parameters<typeof ApiDatabase.Service.transaction>[0]
>[0];

const readRowsRead = (transaction: Transaction) =>
  transaction
    .execute(
      sql`select sum(seq_tup_read + coalesce(idx_tup_fetch, 0))::text as "rowsRead" from pg_stat_xact_user_tables`,
    )
    .pipe(Effect.map((result) => decodeRowsRead(result).rows[0].rowsRead));

const seedOrganizationLoots = Effect.fnUntraced(function* (
  transaction: Transaction,
  smallOrganizations: number,
) {
  yield* transaction.execute(
    sql`insert into ${guildTable} (id, name, "ownerId", "updatedAt")
              select 'small-organization-' || n, 'Small', 'owner', now() from generate_series(1, ${smallOrganizations}::int) n
              union all select ${largeOrganization}, 'Large', 'owner', now()`,
  );
  yield* transaction.execute(
    sql`with loots as (
                insert into ${lootTable} ("uniqueId", world, "gameVersion", source, location, "updatedAt")
                select 'loot-list-plans-' || n, 'tempest', 'pl', 'FIGHT', 'map', now()
                from generate_series(1, ${smallOrganizations + LARGE_ORGANIZATION_LOOTS}::int) n
                returning id, "createdAt", split_part("uniqueId", '-', 4)::int as n
              )
              insert into ${organizationLootRecordTable} ("lootId", "guildId", "lootWorld", "lootCreatedAt", "lootRarityMask", "npcTypeMask", "npcVisibility", "updatedAt")
              select id, case when n <= ${smallOrganizations}::int then 'small-organization-' || n else ${largeOrganization} end,
                'tempest', "createdAt", 0, 0, '{[-1,0)}', now()
              from loots`,
  );
});

const runRolledBack = <E>(
  scenario: (transaction: Transaction) => Effect.Effect<void, E>,
) =>
  runtime.runPromise(
    Effect.flatMap(ApiDatabase, (database) =>
      database.transaction((transaction) =>
        Effect.andThen(scenario(transaction), Effect.fail(rollback)),
      ),
    ).pipe(
      Effect.catchIf(
        (error) => error === rollback,
        () => Effect.void,
      ),
    ),
  );

describe("loot list work on a reused connection", () => {
  it("keeps finding a rare player without reading the whole Organization", () =>
    runRolledBack((transaction) =>
      Effect.gen(function* () {
        yield* seedOrganizationLoots(transaction, SMALL_ORGANIZATIONS);
        yield* transaction.execute(
          sql`insert into ${playerSnapshotTable} (world, "accountId", "characterId", "snapshotHash", name)
              select 'tempest', n, n, 'hash', 'player-' || n from generate_series(1, ${REGULAR_PLAYERS + RARE_PLAYERS}::int) n`,
        );
        yield* transaction.execute(
          sql`insert into ${lootPlayerTable} ("lootId", "playerSnapshotId")
              select record."lootId", player.id
              from (select "lootId", row_number() over (order by "lootId") as n from ${organizationLootRecordTable} where "guildId" = ${largeOrganization}) record
              join ${playerSnapshotTable} player on player.world = 'tempest'
                and player."accountId" in (1 + record.n % ${REGULAR_PLAYERS}::int, ${REGULAR_PLAYERS}::int + record.n)`,
        );
        yield* transaction.execute(
          sql`analyze ${lootTable}, ${organizationLootRecordTable}, ${playerSnapshotTable}, ${lootPlayerTable}`,
        );

        const persistence = makeLootQueryPersistence(transaction);

        const rowsRead = readRowsRead(transaction);

        const readsPerExecution = yield* Effect.forEach(
          Array.from(
            { length: RARE_PLAYERS },
            (_, index) => `player-${REGULAR_PLAYERS + 1 + index}`,
          ),
          (player) =>
            Effect.gen(function* () {
              const before = yield* rowsRead;

              const lootIds = yield* persistence.findIds({
                guildId: largeOrganization,
                permissions: [Capability.OWNER],
                roles: [],
                filters: {
                  world: "tempest",
                  players: [player],
                },
                limit: 21,
              });

              expect(lootIds).toHaveLength(1);

              return (yield* rowsRead) - before;
            }),
        );

        expect(Math.max(...readsPerExecution)).toBeLessThan(
          LARGE_ORGANIZATION_LOOTS / 10,
        );
      }),
    ));

  it("loads a page without reading every stored snapshot when loots look larger than they are", () =>
    runRolledBack((transaction) =>
      Effect.gen(function* () {
        yield* seedOrganizationLoots(transaction, 0);
        yield* transaction.execute(
          sql`insert into ${itemSnapshotTable} ("itemId", "gameVersion", "statsHash", "snapshotHash", name, icon, "statRaw", "statsSnapshot")
            select n, 'pl', 'stats-' || n, 'page-plans-' || n, 'item-' || n, 'item.gif', '', '{}' from generate_series(1, ${STORED_SNAPSHOTS}::int) n`,
        );
        yield* transaction.execute(
          sql`insert into ${playerSnapshotTable} (world, "accountId", "characterId", "snapshotHash", name)
            select 'tempest', n, n, 'page-plans', 'player-' || n from generate_series(1, ${STORED_SNAPSHOTS}::int) n`,
        );
        yield* transaction.execute(
          sql`insert into ${lootItemTable} ("lootId", "itemSnapshotId", hid)
            select record."lootId", item.id, 'hid-' || item.id
            from (select "lootId", row_number() over (order by "lootId") as n from ${organizationLootRecordTable} where "guildId" = ${largeOrganization}) record
            join ${itemSnapshotTable} item on item."snapshotHash" = 'page-plans-' || (1 + record.n % ${STORED_SNAPSHOTS}::int)`,
        );
        yield* transaction.execute(
          sql`insert into ${lootPlayerTable} ("lootId", "playerSnapshotId")
            select record."lootId", player.id
            from (select "lootId", row_number() over (order by "lootId") as n from ${organizationLootRecordTable} where "guildId" = ${largeOrganization}) record
            join ${playerSnapshotTable} player on player."snapshotHash" = 'page-plans' and player."accountId" = 1 + record.n % ${STORED_SNAPSHOTS}::int`,
        );
        yield* transaction.execute(
          sql`alter table ${lootItemTable} alter column "lootId" set (n_distinct = ${sql.raw(String(SAMPLED_DISTINCT_LOOTS))})`,
        );
        yield* transaction.execute(
          sql`alter table ${lootPlayerTable} alter column "lootId" set (n_distinct = ${sql.raw(String(SAMPLED_DISTINCT_LOOTS))})`,
        );
        yield* transaction.execute(
          sql`analyze ${lootTable}, ${organizationLootRecordTable}, ${itemSnapshotTable}, ${playerSnapshotTable}, ${lootItemTable}, ${lootPlayerTable}`,
        );

        const rowsRead = readRowsRead(transaction);
        const before = yield* rowsRead;

        const page = yield* makeLootQueryPersistence(transaction).findMany({
          guildId: largeOrganization,
          permissions: [Capability.OWNER],
          roles: [],
          filters: { world: "tempest" },
          limit: PAGE_SIZE,
        });

        expect(
          page.map(({ lootItems, lootPlayers }) => [
            lootItems.length,
            lootPlayers.length,
          ]),
        ).toEqual(Array.from({ length: PAGE_SIZE }, () => [1, 1]));
        expect((yield* rowsRead) - before).toBeLessThan(STORED_SNAPSHOTS / 4);
      }),
    ));
});
