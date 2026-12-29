import { afterAll, beforeAll, expect, it } from "bun:test";
import type { PublishOptions } from "@lootlog/messaging";
import type { CatalogItemRevisions } from "@lootlog/protocol/rabbit/catalog";
import type { GameVersion } from "@lootlog/schema/game-version";
import { Effect, ManagedRuntime } from "effect";
import { ApiDatabase, ApiDatabaseLive } from "#src/database/drizzle/database";
import {
  itemSnapshotTable,
  lootItemTable,
  lootTable,
} from "#src/database/drizzle/loot.schema";
import { makeItemRevisionsPublisher } from "#src/loots/item-revisions-publisher";

const runtime = ManagedRuntime.make(ApiDatabaseLive);

let database: typeof ApiDatabase.Service;

beforeAll(async () => {
  database = await runtime.runPromise(ApiDatabase);
});

afterAll(async () => {
  await runtime.dispose();
});

const REVISED_ITEM = 910_001;

const ITEM_IN_BOTH_VERSIONS = 910_002;

const lootSnapshot = Effect.fnUntraced(function* (
  itemId: number,
  gameVersion: GameVersion,
  stat: string,
  lootedAt: ReadonlyArray<string>,
) {
  const [snapshot] = yield* database
    .insert(itemSnapshotTable)
    .values({
      itemId,
      gameVersion,
      statsHash: crypto.randomUUID(),
      name: "Podziemna gwiazda",
      icon: "item.gif",
      lvl: 218,
      statRaw: stat,
      statsSnapshot: {},
    })
    .returning({ id: itemSnapshotTable.id });

  for (const day of lootedAt) {
    const createdAt = new Date(`${day}T12:00:00Z`);

    const [loot] = yield* database
      .insert(lootTable)
      .values({
        uniqueId: crypto.randomUUID(),
        world: "test",
        gameVersion,
        source: "FIGHT",
        location: "Grota",
        createdAt,
        updatedAt: createdAt,
      })
      .returning({ id: lootTable.id });

    yield* database.insert(lootItemTable).values({
      lootId: loot!.id,
      itemSnapshotId: snapshot!.id,
      hid: crypto.randomUUID(),
    });
  }
});

it("publishes the items looted in several revisions within one game version, dated by loot time and not by loot order", async () => {
  const published: PublishOptions[] = [];

  await runtime.runPromise(
    Effect.gen(function* () {
      yield* lootSnapshot(REVISED_ITEM, "pl", "wound=25", [
        "2026-08-20",
        "2026-08-10",
        "2026-08-15",
      ]);
      yield* lootSnapshot(REVISED_ITEM, "pl", "wound=20", [
        "2026-07-10",
        "2026-07-20",
        "2026-07-15",
      ]);
      yield* lootSnapshot(REVISED_ITEM, "pl", "wound=99", []);
      yield* lootSnapshot(ITEM_IN_BOTH_VERSIONS, "pl", "wound=1", [
        "2026-07-10",
      ]);
      yield* lootSnapshot(ITEM_IN_BOTH_VERSIONS, "en", "wound=2", [
        "2026-08-10",
      ]);

      yield* makeItemRevisionsPublisher(database, {
        publish: (message) => Effect.sync(() => void published.push(message)),
      });
    }),
  );

  const items = published
    .flatMap((message): CatalogItemRevisions[] =>
      JSON.parse(new TextDecoder().decode(message.content)),
    )
    .filter(({ id }) => id === REVISED_ITEM || id === ITEM_IN_BOTH_VERSIONS);

  expect(items).toEqual([
    {
      gameVersion: "pl",
      id: REVISED_ITEM,
      revisions: [
        {
          name: "Podziemna gwiazda",
          icon: "item.gif",
          lvl: 218,
          stat: "wound=25",
          previousName: "Podziemna gwiazda",
          previousIcon: "item.gif",
          previousStat: "wound=20",
          changedAfter: "2026-07-20",
          changedBy: "2026-08-10",
        },
      ],
    },
  ]);
});
