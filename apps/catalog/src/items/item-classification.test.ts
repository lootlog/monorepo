import { expect, test } from "bun:test";
import { PermissionDeniedError } from "@lootlog/protocol/http/errors";
import { Effect, Exit } from "effect";
import type { CatalogChange } from "#src/database/catalog-store";
import type { NpcEntry } from "#src/npcs/npcs.service";
import { catalogIndexes, ITEMS_INDEX } from "#src/projection/catalog-indexes";
import {
  itemClassificationKey,
  makeItemClassificationModule,
} from "./item-classification.js";
import type { ItemEntry } from "./items.service.js";

const OBRACZKA_PRZEBIEGLOSCI = 28_786;

// SAFETY: classifying an item reads only its id, stat and first sighting.
const classifiedItem = {
  id: OBRACZKA_PRZEBIEGLOSCI,
  stat: "",
  firstSeenAt: 1,
} as ItemEntry;

const project = (
  entries: ReadonlyArray<{ gameVersion: string; stat: string }>,
) =>
  catalogIndexes[ITEMS_INDEX].toDocuments(
    entries.map((entry) => ({ id: OBRACZKA_PRZEBIEGLOSCI, ...entry })),
    new Map([
      [
        itemClassificationKey({
          gameVersion: "pl",
          id: OBRACZKA_PRZEBIEGLOSCI,
        }),
        { event: false, retired: true },
      ],
    ]),
  );

test("a classification applies to its own game version only and cannot take the event away from an item the game labels with it", () => {
  expect(
    project([
      { gameVersion: "pl", stat: "lvl=290" },
      { gameVersion: "pl", stat: "etiquette=Halloween 2026 r." },
      { gameVersion: "en", stat: "lvl=290" },
    ]),
  ).toMatchObject([
    { event: false, retired: true },
    { event: true, retired: true },
    { event: false, retired: false },
  ]);
});

test("only a catalog moderator can classify an item, and a refused change writes nothing", async () => {
  const writes: string[] = [];

  const unused = () => Effect.die(new Error("Not under test"));

  const change: CatalogChange<ItemEntry, NpcEntry> = {
    itemsByUids: unused,
    itemsByMonsterKey: unused,
    itemsByIds: () => Effect.succeed([classifiedItem]),
    saveItems: () => Effect.sync(() => writes.push("projection")),
    npcsByUids: unused,
    npcsByMonsterKeys: unused,
    saveNpcs: unused,
    saveNpcLoots: unused,
    saveItemClassification: () => Effect.sync(() => writes.push("decision")),
  };

  const { updateItem } = makeItemClassificationModule((run) => run(change));

  const classify = (roles: ReadonlyArray<"wiki-moderator">) =>
    Effect.runPromiseExit(
      updateItem(
        { userId: "user", roles },
        { gameVersion: "pl", itemId: OBRACZKA_PRZEBIEGLOSCI },
        { event: true, retired: true },
      ),
    );

  const refused = await classify([]);

  expect(Exit.isFailure(refused) && Exit.findErrorOption(refused)).toEqual(
    expect.objectContaining({ value: expect.any(PermissionDeniedError) }),
  );
  expect(writes).toEqual([]);

  expect(Exit.isSuccess(await classify(["wiki-moderator"]))).toBe(true);
  expect(writes).toEqual(["decision", "projection"]);
});
