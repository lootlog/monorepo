import { requireIsolatedTestDatabase } from "./isolated-test-database.js";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { Client } from "pg";
import { ManagedRuntime, Schema } from "effect";
import { ApiDatabase, ApiDatabaseLive } from "#src/database/drizzle/database";
import { runLootStatsQuery } from "#src/loots/query/loot-stats-query";
import { buildUserWrappedTeammatesQuery } from "#src/wrapped/user-wrapped-query";

const client = new Client({ connectionString: requireIsolatedTestDatabase() });

const runtime = ManagedRuntime.make(ApiDatabaseLive);

let database: typeof ApiDatabase.Service;

const Ids = Schema.Array(Schema.Struct({ id: Schema.Finite }));

const one = async (sql: string, values: unknown[]) => {
  const [row] = Schema.decodeSync(Ids)((await client.query(sql, values)).rows);

  if (!row) throw new Error("Missing fixture row");

  return row.id;
};

type Character = {
  readonly world: string;
  readonly accountId: number;
  readonly characterId: number;
};

const fight = async (
  world: string,
  party: readonly (Character & { readonly name: string })[],
  options: { legend?: boolean } = {},
) => {
  const lootId = await one(
    `INSERT INTO "Loot" ("uniqueId",world,"gameVersion",source,location,"createdAt","updatedAt") VALUES ($1,$2,'pl','FIGHT','map',now(),now()) RETURNING id`,
    [crypto.randomUUID(), world],
  );

  if (options.legend)
    await client.query(
      `WITH item AS (INSERT INTO "ItemSnapshot" ("itemId","statsHash",name,icon,"statRaw","statsSnapshot","itemType",lvl,rarity,"gameVersion") VALUES (9,$2,'Legend','legend.png','','{}'::jsonb,'Sword',100,'LEGENDARY','pl') RETURNING id)
      INSERT INTO "LootItem" ("lootId","itemSnapshotId",hid) SELECT $1,id,$2 FROM item`,
      [lootId, crypto.randomUUID()],
    );

  for (const member of party)
    await client.query(
      `WITH player AS (INSERT INTO "PlayerSnapshot" (world,"accountId","characterId","snapshotHash",name) VALUES ($2,$3,$4,$5,$6) RETURNING id)
      INSERT INTO "LootPlayer" ("lootId","playerSnapshotId") SELECT $1,id FROM player`,
      [
        lootId,
        member.world,
        member.accountId,
        member.characterId,
        crypto.randomUUID(),
        member.name,
      ],
    );

  return lootId;
};

const teammatesOf = (lootIds: readonly number[], ownAccountId: number) =>
  runtime.runPromise(
    runLootStatsQuery(
      "test.wrapped-teammates",
      buildUserWrappedTeammatesQuery(database, {
        lootIds,
        ownAccountIds: [ownAccountId],
      }),
    ),
  );

let nextId = 700_000;

describe("Wrapped teammates", () => {
  beforeAll(async () => {
    await client.connect();
    database = await runtime.runPromise(ApiDatabase);
  });
  afterAll(async () => {
    await client.end();
    await runtime.dispose();
  });

  it("gives both players of a duo the same shared fights, under the partner's newest name", async () => {
    const world = `world-${crypto.randomUUID()}`;
    const elsewhere = `world-${crypto.randomUUID()}`;
    const first = { world, accountId: nextId++, characterId: nextId++ };
    const firstAlt = { ...first, characterId: nextId++ };
    const second = { world, accountId: nextId++, characterId: nextId++ };

    const namesake = {
      world: elsewhere,
      accountId: 0,
      characterId: second.characterId,
    };

    const firstLoots = [
      await fight(world, [
        { ...first, name: "Pierwszy" },
        { ...second, name: "Stary nick" },
      ]),
      await fight(
        world,
        [
          { ...first, name: "Pierwszy" },
          { ...second, name: "Stary nick" },
        ],
        { legend: true },
      ),
      await fight(world, [
        { ...first, name: "Pierwszy" },
        { ...second, name: "Nowy nick" },
      ]),
      await fight(world, [
        { ...firstAlt, name: "Alt" },
        { ...second, name: "Nowy nick" },
      ]),
      await fight(elsewhere, [
        { ...first, world: elsewhere, name: "Pierwszy" },
        { ...namesake, name: "Ktos inny" },
      ]),
    ];

    const secondLoots = firstLoots.slice(0, 4);

    const seenByFirst = await teammatesOf(firstLoots, first.accountId);
    const seenBySecond = await teammatesOf(secondLoots, second.accountId);

    expect(
      seenByFirst.toSorted((left, right) => right.loots - left.loots),
    ).toEqual([
      expect.objectContaining({ name: "Nowy nick", loots: 3, legends: 1 }),
      expect.objectContaining({ name: "Ktos inny", loots: 1, legends: 0 }),
    ]);
    expect(seenBySecond).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "Pierwszy", loots: 3, legends: 1 }),
        expect.objectContaining({ name: "Alt", loots: 1, legends: 0 }),
      ]),
    );
  });
});
