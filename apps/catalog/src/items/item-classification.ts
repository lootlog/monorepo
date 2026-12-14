import type { GameVersion } from "@lootlog/schema/game-version";
import { itemStatValue } from "@lootlog/domain/item-stat";
import { and, eq, inArray } from "drizzle-orm";
import { Effect } from "effect";
import { chunk, maxBy } from "es-toolkit";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import type {
  CatalogItemClassificationDto_Output,
  CatalogItemClassificationParams,
} from "#src/http-api/contracts/classification/schemas";
import {
  type CatalogCaller,
  requireCatalogModerator,
} from "#src/shared/catalog-caller";
import type { CatalogWrite } from "./items.service.js";
import type {
  CatalogDatabaseValue,
  CatalogTransaction,
} from "#src/database/database";
import { catalogItemClassificationTable } from "#src/database/schema";

const READ_BATCH = 1000;

export type ItemClassificationDecision = {
  readonly event: boolean;
  readonly retired: boolean;
};

export type ItemClassifications = ReadonlyMap<
  string,
  ItemClassificationDecision
>;

export const itemClassificationKey = (item: {
  readonly gameVersion: string;
  readonly id: number;
}) => `${item.gameVersion}:${item.id}`;

export const classifyItem = (
  stat: string,
  decision: ItemClassificationDecision | undefined,
): ItemClassificationDecision => ({
  event:
    itemStatValue(stat, "etiquette") !== undefined ||
    (decision?.event ?? false),
  retired: decision?.retired ?? false,
});

export const loadItemClassifications = (
  executor: CatalogDatabaseValue | CatalogTransaction,
  items: ReadonlyArray<{
    readonly gameVersion: GameVersion;
    readonly id: number;
  }>,
) =>
  Effect.forEach(
    new Set(items.map(({ gameVersion }) => gameVersion)),
    (gameVersion) =>
      Effect.forEach(
        chunk(
          [
            ...new Set(
              items.flatMap((item) =>
                item.gameVersion === gameVersion ? [item.id] : [],
              ),
            ),
          ],
          READ_BATCH,
        ),
        (ids) =>
          executor
            .select({
              gameVersion: catalogItemClassificationTable.gameVersion,
              id: catalogItemClassificationTable.itemId,
              event: catalogItemClassificationTable.event,
              retired: catalogItemClassificationTable.retired,
            })
            .from(catalogItemClassificationTable)
            .where(
              and(
                eq(catalogItemClassificationTable.gameVersion, gameVersion),
                inArray(catalogItemClassificationTable.itemId, ids),
              ),
            ),
      ),
  ).pipe(
    Effect.map(
      (pages): ItemClassifications =>
        new Map(
          pages
            .flat(2)
            .map((row) => [
              itemClassificationKey(row),
              { event: row.event, retired: row.retired },
            ]),
        ),
    ),
  );

export const makeItemClassificationModule = (write: CatalogWrite) => {
  const updateItem = (
    caller: CatalogCaller,
    { gameVersion, itemId }: CatalogItemClassificationParams,
    decision: ItemClassificationDecision,
  ) =>
    Effect.gen(function* () {
      yield* requireCatalogModerator(caller);

      return yield* write((change) =>
        Effect.gen(function* () {
          const items = yield* change.itemsByIds(gameVersion, [itemId]);

          const latest = maxBy(items, ({ firstSeenAt }) => firstSeenAt ?? 0);

          if (!latest) {
            return yield* new ResourceNotFoundError("Catalog item not found");
          }

          yield* change.saveItemClassification({
            gameVersion,
            itemId,
            ...decision,
            changedByUserId: caller.userId,
          });
          yield* change.saveItems(items);

          return {
            gameVersion,
            itemId,
            ...classifyItem(latest.stat, decision),
          } satisfies CatalogItemClassificationDto_Output;
        }),
      );
    });

  return { updateItem };
};

export type ItemClassificationModule = ReturnType<
  typeof makeItemClassificationModule
>;
