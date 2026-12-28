import { waitFor } from "@lootlog/database/wait-for";
import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import { makePostgresLayer } from "@lootlog/database";
import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from "@testcontainers/postgresql";
import { Effect, Layer, ManagedRuntime, Redacted } from "effect";
import { Meilisearch } from "meilisearch";
import pg from "pg";
import { makeCatalogModule } from "#src/catalog/catalog.service";
import { makeCatalogStore } from "#src/database/catalog-store";
import { CatalogDatabase } from "#src/database/database";
import { migrateCatalogDatabase } from "#src/database/migrate";
import {
  itemCatalogKey,
  type ItemEntry,
  makeItemsModule,
} from "#src/items/items.service";
import { makeItemClassificationModule } from "#src/items/item-classification";
import {
  makeNpcsModule,
  npcCatalogKey,
  type NpcEntry,
} from "#src/npcs/npcs.service";
import { ITEMS_INDEX, NPCS_INDEX } from "#src/projection/catalog-indexes";

let postgres: StartedPostgreSqlContainer;

let pool: pg.Pool;

let runtime: ManagedRuntime.ManagedRuntime<CatalogDatabase, unknown>;

let projected: Map<string, Map<string, object>>;

let projectionWrites: number;

let failure: "submit" | "task" | undefined;

const meilisearch = new Meilisearch({
  host: "http://search.invalid",
  httpClient: (input, init) => {
    const url = new URL(String(input));

    if (url.pathname.startsWith("/tasks/") && failure === "task")
      return Promise.resolve({
        uid: 1,
        status: "failed",
        error: { code: "invalid_document_id", message: "invalid document" },
      });

    if (url.pathname.startsWith("/tasks/"))
      return Promise.resolve({ uid: 1, status: "succeeded" });

    if (failure === "submit")
      return Promise.reject(new Error("search is down"));

    if (failure === "task")
      return Promise.resolve({ taskUid: 1, status: "enqueued" });

    const indexName = url.pathname.split("/")[2] ?? "";
    const index = projected.get(indexName) ?? new Map();

    for (const document of JSON.parse(String(init?.body))) {
      index.set(document.uid, document);
    }

    projected.set(indexName, index);
    projectionWrites += 1;

    return Promise.resolve({ taskUid: 1, status: "enqueued" });
  },
});

beforeAll(async () => {
  postgres = await new PostgreSqlContainer("postgres:18.7-alpine")
    .withDatabase("catalog")
    .withUsername("lootlog")
    .withPassword("lootlog")
    .withStartupTimeout(60_000)
    .start();
  pool = new pg.Pool({ connectionString: postgres.getConnectionUri() });

  const postgresLayer = makePostgresLayer({
    url: Redacted.make(postgres.getConnectionUri()),
  });

  await Effect.runPromise(
    migrateCatalogDatabase.pipe(Effect.provide(postgresLayer)),
  );
  runtime = ManagedRuntime.make(
    CatalogDatabase.layer.pipe(Layer.provide(postgresLayer)),
  );
}, 90_000);

afterAll(async () => {
  await runtime?.dispose();
  await pool?.end();
  await postgres?.stop();
});

beforeEach(async () => {
  projected = new Map();
  projectionWrites = 0;
  failure = undefined;
  await pool.query(`TRUNCATE "CatalogItem", "CatalogNpc"`);
  await pool.query(
    `DELETE FROM "CatalogItemClassification" WHERE "changedByUserId" IS NOT NULL`,
  );
});

const catalog = <A>(
  run: (modules: {
    items: ReturnType<typeof makeItemsModule>;
    npcs: ReturnType<typeof makeNpcsModule>;
    reads: ReturnType<typeof makeCatalogModule>;
    classification: ReturnType<typeof makeItemClassificationModule>;
  }) => Effect.Effect<A, unknown>,
) =>
  runtime.runPromise(
    Effect.gen(function* () {
      const { read, write } = makeCatalogStore(
        yield* CatalogDatabase,
        meilisearch,
      );

      return yield* run({
        items: makeItemsModule(write),
        npcs: makeNpcsModule(write),
        reads: makeCatalogModule(meilisearch, read),
        classification: makeItemClassificationModule(write),
      });
    }),
  );

const storedItem = async (uid: string) =>
  (
    await pool.query<{ document: Partial<ItemEntry> }>(
      `SELECT document FROM "CatalogItem" WHERE uid = $1`,
      [uid],
    )
  ).rows[0]?.document;

const storedNpcs = async () =>
  (
    await pool.query<{ document: Partial<NpcEntry> }>(
      `SELECT document FROM "CatalogNpc" ORDER BY uid`,
    )
  ).rows.map(({ document }) => document);

const item = (id: number, world = "new") => ({
  id,
  name: `Item ${id}`,
  worlds: [world],
  icon: "item.gif",
  stat: "",
  lvl: 1,
  rarity: null,
  type: null,
  gameVersion: "pl" as const,
  observedAt: "2026-10-01T00:00:00.000Z",
});

function npcDrop(id: number, name: string) {
  return {
    id,
    identityNamespace: "template" as const,
    name,
    lvl: 100,
    icon: "npc.gif",
    type: "HERO",
    margonemType: 2,
    gameVersion: "pl" as const,
  };
}

test("keeps an item's worlds, earliest sighting and every NPC of its edition across batches and reordered deliveries", async () => {
  const nosferatu = npcDrop(7001, "Nosferatu");
  const vampire = npcDrop(7002, "Wampir");

  await catalog(({ items }) =>
    items.indexItems({
      items: [
        {
          ...item(1, "old"),
          observedAt: "2026-10-20T12:00:00.000Z",
          droppedBy: nosferatu,
        },
      ],
    }),
  );
  await catalog(({ items }) =>
    items.indexItems({
      items: [
        {
          ...item(1),
          observedAt: "2026-10-25T08:00:00.000Z",
          droppedBy: nosferatu,
        },
        {
          ...item(1, "other"),
          observedAt: "2026-10-18T21:30:00.000Z",
          droppedBy: vampire,
        },
        {
          ...item(1),
          observedAt: "2026-10-19T10:00:00.000Z",
          droppedBy: { ...npcDrop(7003, "Negthotep"), gameVersion: "en" },
        },
      ],
    }),
  );

  const uid = itemCatalogKey(item(1));
  const entry = await storedItem(uid);

  expect(entry).toMatchObject({
    worlds: ["new", "old", "other"],
    firstSeenAt: Date.parse("2026-10-18T21:30:00.000Z"),
    droppedByKeys: [npcCatalogKey(nosferatu), npcCatalogKey(vampire)],
    droppedByMonsterKeys: ["pl_Nosferatu_HERO", "pl_Wampir_HERO"],
  });
  expect(projected.get(ITEMS_INDEX)?.get(uid)).toEqual({
    ...entry,
    category: "other",
    event: false,
    retired: false,
    foldedName: "Item 1",
  });
});

test("lists a classified item, and an item the game labels with its event, as event items from the migrated classification", async () => {
  const OBRACZKA_PRZEBIEGLOSCI = 28_786;

  await catalog(({ items }) =>
    items.indexItems({
      items: [
        item(OBRACZKA_PRZEBIEGLOSCI),
        { ...item(2), stat: "etiquette=Halloween 2026 r." },
        item(3),
      ],
    }),
  );

  expect(
    [OBRACZKA_PRZEBIEGLOSCI, 2, 3].map((id) =>
      projected.get(ITEMS_INDEX)?.get(itemCatalogKey(item(id))),
    ),
  ).toMatchObject([
    { event: true, retired: false },
    { event: true, retired: false },
    { event: false, retired: false },
  ]);
});

test("a moderator's classification lists every name of that item at once, and later loots keep it", async () => {
  const moderator = { userId: "moderator", roles: ["wiki-moderator"] as const };
  const renamed = { ...item(1), name: "Renamed item" };

  await catalog(({ items }) =>
    items.indexItems({ items: [item(1), renamed, item(2)] }),
  );
  projected = new Map();

  const saved = await catalog(({ classification }) =>
    classification.updateItem(
      moderator,
      { gameVersion: "pl", itemId: 1 },
      { event: false, retired: true },
    ),
  );

  expect(saved).toEqual({
    gameVersion: "pl",
    itemId: 1,
    event: false,
    retired: true,
  });
  expect(new Set(projected.get(ITEMS_INDEX)?.keys())).toEqual(
    new Set([itemCatalogKey(item(1)), itemCatalogKey(renamed)]),
  );
  expect(
    projected.get(ITEMS_INDEX)?.get(itemCatalogKey(renamed)),
  ).toMatchObject({ retired: true });

  await catalog(({ items }) =>
    items.indexItems({ items: [{ ...item(1), worlds: ["later"] }] }),
  );

  expect(
    projected.get(ITEMS_INDEX)?.get(itemCatalogKey(item(1))),
  ).toMatchObject({ worlds: ["later", "new"], retired: true });
});

test("keeps each edition and name of one item as its own entry", async () => {
  const trophy = (name: string, gameVersion: "en" | "pl") => ({
    ...item(62_271),
    name,
    gameVersion,
  });

  await catalog(({ items }) =>
    items.indexItems({
      items: [
        trophy("Seth's War Trophy", "pl"),
        trophy("Wojenne trofeum Seta", "pl"),
        trophy("Seth's War Trophy", "en"),
      ],
    }),
  );

  expect(projected.get(ITEMS_INDEX)?.size).toBe(3);
});

test("a new loot of an item keeps its drop rates, retirements and changes", async () => {
  const nosferatu = npcDrop(7001, "Nosferatu");
  const kostucha = npcDrop(7004, "Kostucha");
  const uid = itemCatalogKey(item(1));

  await catalog(({ items }) =>
    items.indexItems({
      items: [
        { ...item(1), droppedBy: nosferatu },
        { ...item(1), droppedBy: kostucha },
      ],
    }),
  );
  await catalog(({ items }) =>
    Effect.gen(function* () {
      yield* items.setMonsterDrops({
        monsters: [
          {
            gameVersion: "pl",
            name: "Nosferatu",
            type: "HERO",
            retiredItemIds: [],
            lootMode: "SHARED",
            dropRates: [
              { itemId: 1, drops: 12, kills: 300, rolls: 900, basis: "PARTY" },
            ],
          },
          {
            gameVersion: "pl",
            name: "Kostucha",
            type: "HERO",
            retiredItemIds: [1],
            lootMode: "SHARED",
            dropRates: [],
          },
        ],
      });
      yield* items.setItemRevisions({
        items: [
          {
            gameVersion: "pl",
            id: 1,
            revisions: [
              {
                name: "Item 1",
                icon: "item.gif",
                lvl: 1,
                stat: "",
                previousName: "Item 1",
                previousIcon: "old.gif",
                previousStat: "",
                changedAfter: "2026-09-30",
                changedBy: "2026-10-01",
              },
            ],
          },
        ],
      });
    }),
  );

  await catalog(({ items }) =>
    items.indexItems({
      items: [{ ...item(1, "later"), droppedBy: nosferatu }],
    }),
  );

  expect(await storedItem(uid)).toMatchObject({
    worlds: ["later", "new"],
    dropRates: [
      {
        monsterKey: "pl_Nosferatu_HERO",
        drops: 12,
        kills: 300,
        rolls: 900,
        basis: "PARTY",
        lootMode: "SHARED",
      },
    ],
    retiredDropMonsterKeys: ["pl_Kostucha_HERO"],
    changedOn: "2026-10-01",
  });
  expect(projected.get(ITEMS_INDEX)?.get(uid)).toEqual({
    ...(await storedItem(uid)),
    category: "other",
    event: false,
    retired: false,
    foldedName: "Item 1",
  });
});

test("replaces one monster's drop rates without touching another monster's", async () => {
  await catalog(({ items }) =>
    items.indexItems({
      items: [
        { ...item(2), droppedBy: npcDrop(7001, "Nosferatu") },
        { ...item(2), droppedBy: npcDrop(7004, "Kostucha") },
      ],
    }),
  );

  const monster = (name: string, drops: number) => ({
    gameVersion: "pl" as const,
    name,
    type: "HERO",
    retiredItemIds: [],
    lootMode: "SHARED" as const,
    dropRates: [
      { itemId: 2, drops, kills: 400, rolls: 800, basis: "PARTY" as const },
    ],
  });

  await catalog(({ items }) =>
    items.setMonsterDrops({ monsters: [monster("Kostucha", 4)] }),
  );
  await catalog(({ items }) =>
    items.setMonsterDrops({ monsters: [monster("Nosferatu", 9)] }),
  );

  const rate = {
    kills: 400,
    rolls: 800,
    basis: "PARTY",
    lootMode: "SHARED",
  } as const;

  expect((await storedItem(itemCatalogKey(item(2))))?.dropRates).toEqual([
    { monsterKey: "pl_Kostucha_HERO", drops: 4, ...rate },
    { monsterKey: "pl_Nosferatu_HERO", drops: 9, ...rate },
  ]);
});

test("collects the levels an item was seen at", async () => {
  await catalog(({ items }) =>
    items.indexItems({
      items: [42, 47, 57, 40, 300, 52].map((lvl) => ({ ...item(1), lvl })),
    }),
  );

  expect(await storedItem(itemCatalogKey(item(1)))).toMatchObject({
    observedLevels: [40, 42, 47, 52, 57],
    elasticLevel: true,
  });
});

test("a replayed batch changes nothing and writes nothing to the index", async () => {
  const batch = {
    items: [
      { ...item(1), droppedBy: npcDrop(7001, "Nosferatu") },
      { ...item(3, "other") },
    ],
  };

  await catalog(({ items }) => items.indexItems(batch));
  const first = await storedItem(itemCatalogKey(item(1)));
  const writes = projectionWrites;

  await catalog(({ items }) => items.indexItems(batch));

  expect(await storedItem(itemCatalogKey(item(1)))).toEqual(first);
  expect(projectionWrites).toBe(writes);
});

test.each(["submit", "task"] as const)(
  "rolls back catalog writes on %s failure and indexes the retry",
  async (phase) => {
    failure = phase;

    const indexing = catalog(({ items }) =>
      items.indexItems({ items: [item(1)] }),
    );

    await expect(indexing).rejects.toThrow();
    const uid = itemCatalogKey(item(1));
    expect(await storedItem(uid)).toBeUndefined();

    failure = undefined;
    await catalog(({ items }) => items.indexItems({ items: [item(1)] }));
    const entry = await storedItem(uid);
    expect(entry).toMatchObject({ name: "Item 1", worlds: ["new"] });
    expect(projected.get(ITEMS_INDEX)?.get(uid)).toMatchObject({
      ...entry,
      foldedName: "Item 1",
    });
  },
);

const reuzen = {
  id: 306076,
  identityNamespace: "template" as const,
  name: "Reuzen",
  icon: "reuzen.gif",
  lvl: 244,
  wt: 90,
  type: "COLOSSUS",
  margonemType: 2,
  prof: null,
  world: "berufs",
  gameVersion: "pl" as const,
  lootId: 1,
  observedAt: "2026-10-01T00:00:00.000Z",
};

const formerReuzen = {
  ...reuzen,
  id: 173652,
  identityNamespace: "legacy" as const,
  lvl: 252,
};

test("a rebalanced monster is current only at its newest level, and an older loot retried later does not bring the former level back", async () => {
  await catalog(({ npcs }) =>
    npcs.indexNpcs({ npcs: [{ ...formerReuzen, lootId: 10 }] }),
  );
  await catalog(({ npcs }) =>
    npcs.indexNpcs({ npcs: [{ ...reuzen, lootId: 20 }] }),
  );

  expect(await storedNpcs()).toEqual([
    expect.objectContaining({
      uid: npcCatalogKey(formerReuzen),
      current: false,
    }),
    expect.objectContaining({ uid: npcCatalogKey(reuzen), current: true }),
  ]);

  await catalog(({ npcs }) =>
    npcs.indexNpcs({
      npcs: [{ ...formerReuzen, lootId: 5, world: "tempest" }],
    }),
  );

  expect(await storedNpcs()).toEqual([
    expect.objectContaining({
      uid: npcCatalogKey(formerReuzen),
      current: false,
      worlds: ["berufs", "tempest"],
    }),
    expect.objectContaining({ uid: npcCatalogKey(reuzen), current: true }),
  ]);
  expect([...(projected.get(NPCS_INDEX)?.values() ?? [])]).toEqual(
    expect.arrayContaining(
      (await storedNpcs()).map((npc) =>
        expect.objectContaining({ ...npc, iconDirectory: "" }),
      ),
    ),
  );
});

test("the catalog index names an id the game gave to a later item by that item, lists each current monster once, and an old key finds the monster as it is now", async () => {
  const sethSet = (name: string, observedAt: string) => ({
    ...item(8450),
    name,
    observedAt,
  });

  await catalog(({ items }) =>
    items.indexItems({
      items: [
        sethSet("Magia mrocznego Seta", "2025-06-17T10:00:00.000Z"),
        sethSet("Cholewy mrocznej kolaboracji", "2026-09-24T10:00:00.000Z"),
        item(2),
        { ...item(3), gameVersion: "en" },
      ],
    }),
  );
  await catalog(({ npcs }) =>
    npcs.indexNpcs({ npcs: [{ ...formerReuzen, lootId: 10 }] }),
  );
  await catalog(({ npcs }) =>
    npcs.indexNpcs({ npcs: [{ ...reuzen, lootId: 20 }] }),
  );

  const index = await catalog(({ reads }) =>
    reads.getIndex({ gameVersion: "pl" }),
  );

  expect(index).toEqual({
    items: [
      { id: 2, name: "Item 2" },
      { id: 8450, name: "Cholewy mrocznej kolaboracji" },
    ],
    npcs: [{ id: reuzen.id, name: reuzen.name }],
  });

  const found = await catalog(({ reads }) =>
    reads.getNpcs({ gameVersion: "pl", keys: [npcCatalogKey(formerReuzen)] }),
  );

  expect(found.hits).toEqual([
    expect.objectContaining({ key: npcCatalogKey(reuzen), lvl: reuzen.lvl }),
  ]);
  expect(found.hits[0]).not.toHaveProperty("worlds");
});

test("a monster's maps and former levels reach each identity and survive new loots", async () => {
  const hall = {
    map: "Grota Martwodrzewów - sala",
    share: 0.9,
    tiles: [
      { x: 12, y: 30 },
      { x: 21, y: 7 },
    ],
  };

  const cave = { map: "Grota Martwodrzewów", share: 0.1 };

  const locations = [hall, cave];
  const formerLevels = [{ lvl: 252, until: "2026-01-15" }];

  const monster = {
    gameVersion: "pl" as const,
    name: "Reuzen",
    type: "COLOSSUS",
  };

  await catalog(({ npcs }) =>
    npcs.indexNpcs({
      npcs: [
        { ...formerReuzen, lootId: 10 },
        { ...reuzen, lootId: 20 },
      ],
    }),
  );
  await catalog(({ npcs }) =>
    npcs.setLocations({ monsters: [{ ...monster, locations, formerLevels }] }),
  );
  await catalog(({ npcs }) =>
    npcs.indexNpcs({ npcs: [{ ...reuzen, lootId: 30, world: "tempest" }] }),
  );

  for (const npc of await storedNpcs()) {
    expect(npc).toMatchObject({ locations, formerLevels });
  }

  const found = await catalog(({ reads }) =>
    reads.getNpcs({ gameVersion: "pl", keys: [npcCatalogKey(reuzen)] }),
  );

  expect(found.hits[0]?.locations).toEqual([hall, { ...cave, tiles: [] }]);
});

test("a later loot of an unchanged monster sends nothing to the index and still outranks an older loot of another identity delivered after it", async () => {
  await catalog(({ npcs }) =>
    npcs.indexNpcs({ npcs: [{ ...reuzen, lootId: 20 }] }),
  );

  const writes = projectionWrites;

  await catalog(({ npcs }) =>
    npcs.indexNpcs({ npcs: [{ ...reuzen, lootId: 30 }] }),
  );

  expect(projectionWrites).toBe(writes);

  await catalog(({ npcs }) =>
    npcs.indexNpcs({ npcs: [{ ...formerReuzen, lootId: 25 }] }),
  );

  expect(await storedNpcs()).toEqual([
    expect.objectContaining({
      uid: npcCatalogKey(formerReuzen),
      current: false,
    }),
    expect.objectContaining({ uid: npcCatalogKey(reuzen), current: true }),
  ]);
});

test("a delivery that changes nothing does not wait for a writer, and changes that waited for one keep each other's worlds", async () => {
  await catalog(({ items }) => items.indexItems({ items: [item(1)] }));

  const writer = await pool.connect();

  try {
    await writer.query(
      `SELECT pg_advisory_lock(hashtext('lootlog:catalog:writer'))`,
    );

    await catalog(({ items }) => items.indexItems({ items: [item(1)] }));

    const waiting = ["first", "second"].map((world) =>
      catalog(({ items }) => items.indexItems({ items: [item(1, world)] })),
    );

    await waitFor(
      async () =>
        (
          await pool.query(
            `SELECT FROM pg_locks WHERE locktype = 'advisory' AND NOT granted`,
          )
        ).rowCount === waiting.length,
    );

    await writer.query(
      `SELECT pg_advisory_unlock(hashtext('lootlog:catalog:writer'))`,
    );
    await Promise.all(waiting);
  } finally {
    writer.release(true);
  }

  expect((await storedItem(itemCatalogKey(item(1))))?.worlds).toEqual([
    "first",
    "new",
    "second",
  ]);
}, 15_000);
