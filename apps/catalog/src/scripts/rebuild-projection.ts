import { BunRuntime } from "@effect/platform-bun";
import {
  ensureIndex,
  SEARCH_INDEX_PRIMARY_KEY,
} from "@lootlog/meilisearch/index-settings";
import {
  attemptMeilisearch,
  completeMeilisearchTask,
  type SearchOperationFailure,
} from "@lootlog/meilisearch/operation-failure";
import { getMeilisearchErrorCode } from "@lootlog/meilisearch/query-builder";
import { asc, gt, sql } from "drizzle-orm";
import type { EffectDrizzleQueryError } from "drizzle-orm/effect-core";
import { Effect, Layer, Redacted } from "effect";
import { type EnqueuedTaskPromise, Meilisearch } from "meilisearch";
import { CatalogConfig } from "#src/config/catalog-config";
import { CatalogDatabase, PgClientLive } from "#src/database/database";
import { catalogItemTable, catalogNpcTable } from "#src/database/schema";
import { loadItemClassifications } from "#src/items/item-classification";
import {
  catalogIndexes,
  ITEMS_INDEX,
  type MonsterFirstSeen,
  NPCS_INDEX,
} from "#src/projection/catalog-indexes";

const ROWS_PER_PAGE = 5_000;

const BATCH_PAYLOAD_LIMIT_BYTES = 8 * 1024 * 1024;

const TASK_TIMEOUT_MS = 30 * 60 * 1000;

const rebuildIndexName = (indexName: string) => `${indexName}_rebuild`;

const completeTask = (operation: string, run: () => EnqueuedTaskPromise) =>
  completeMeilisearchTask(operation, run, { timeout: TASK_TIMEOUT_MS });

const hasErrorCode = (error: SearchOperationFailure, code: string) =>
  getMeilisearchErrorCode(error) === code ||
  getMeilisearchErrorCode(error.cause) === code;

const formatDuration = (startedAt: number) =>
  `${((performance.now() - startedAt) / 1000).toFixed(1)}s`;

const toBatches = (documents: ReadonlyArray<object>) => {
  const batches: object[][] = [];
  let batch: object[] = [];
  let batchBytes = 0;

  for (const document of documents) {
    const bytes = Buffer.byteLength(JSON.stringify(document)) + 1;

    if (batch.length > 0 && batchBytes + bytes > BATCH_PAYLOAD_LIMIT_BYTES) {
      batches.push(batch);
      batch = [];
      batchBytes = 0;
    }

    batch.push(document);
    batchBytes += bytes;
  }

  if (batch.length > 0) batches.push(batch);

  return batches;
};

const rebuildProjection = Effect.gen(function* () {
  const config = yield* CatalogConfig;
  const database = yield* CatalogDatabase;
  const startedAt = performance.now();
  const indexes = Object.entries(catalogIndexes);
  const indexNames = indexes.map(([indexName]) => indexName);

  const pageOf =
    <Table extends typeof catalogItemTable | typeof catalogNpcTable>(
      table: Table,
    ) =>
    (after: string) =>
      database
        .select({ uid: table.uid, document: table.document })
        .from(table)
        .where(gt(table.uid, after))
        .orderBy(asc(table.uid))
        .limit(ROWS_PER_PAGE);

  const meilisearch = new Meilisearch({
    host: config.meilisearchHost,
    apiKey: Redacted.value(config.meilisearchApiKey),
  });

  const dropIndex = (indexName: string) =>
    completeTask("catalog.rebuild.drop", () =>
      meilisearch.deleteIndex(indexName),
    ).pipe(
      Effect.asVoid,
      Effect.catchIf(
        (error) => hasErrorCode(error, "index_not_found"),
        () => Effect.void,
      ),
    );

  const monsterFirstSeen = Effect.map(
    database
      .select({
        monsterKey: catalogNpcTable.monsterKey,
        firstSeenAt: sql<
          string | null
        >`min((${catalogNpcTable.document}->>'firstSeenAt')::bigint)`,
      })
      .from(catalogNpcTable)
      .groupBy(catalogNpcTable.monsterKey),
    (rows): MonsterFirstSeen =>
      new Map(
        rows.flatMap(({ monsterKey, firstSeenAt }) =>
          firstSeenAt === null
            ? []
            : [[monsterKey, Number(firstSeenAt)] as const],
        ),
      ),
  );

  const fill = Effect.fnUntraced(function* <Document extends object, Context>(
    indexName: string,
    readPage: (
      after: string,
    ) => Effect.Effect<
      ReadonlyArray<{ readonly uid: string; readonly document: Document }>,
      EffectDrizzleQueryError
    >,
    contextOf: (
      documents: ReadonlyArray<Document>,
    ) => Effect.Effect<Context, EffectDrizzleQueryError>,
    toDocuments: (
      documents: ReadonlyArray<Document>,
      context: Context,
    ) => object[],
  ) {
    const filledAt = performance.now();

    const index = meilisearch.index(rebuildIndexName(indexName));
    const enqueued: EnqueuedTaskPromise[] = [];
    let after = "";
    let count = 0;

    for (;;) {
      const rows = yield* readPage(after);
      const documents = rows.map(({ document }) => document);

      for (const batch of toBatches(
        toDocuments(documents, yield* contextOf(documents)),
      )) {
        const task = index.addDocuments(batch, {
          primaryKey: SEARCH_INDEX_PRIMARY_KEY,
        });

        yield* attemptMeilisearch("catalog.rebuild.enqueue", () => task);
        enqueued.push(task);
      }

      count += rows.length;

      const last = rows.at(-1);

      if (!last || rows.length < ROWS_PER_PAGE) break;
      after = last.uid;
    }

    yield* Effect.forEach(
      enqueued,
      (task) => completeTask("catalog.rebuild.fill", () => task),
      { discard: true },
    );
    yield* Effect.log(
      `${indexName}: ${count} entries in ${formatDuration(filledAt)}`,
    );
  });

  yield* Effect.log(
    `Rebuilding the catalog indexes at ${config.meilisearchHost}`,
  );

  yield* Effect.forEach(indexNames.map(rebuildIndexName), dropIndex, {
    concurrency: "unbounded",
    discard: true,
  });
  yield* Effect.forEach(
    indexNames.flatMap((indexName) => [indexName, rebuildIndexName(indexName)]),
    (indexName) => ensureIndex(meilisearch, indexName),
    { concurrency: "unbounded", discard: true },
  );
  yield* Effect.forEach(
    indexes,
    ([indexName, { settings }]) =>
      completeTask("catalog.rebuild.settings", () =>
        meilisearch.index(rebuildIndexName(indexName)).updateSettings(settings),
      ),
    { concurrency: "unbounded", discard: true },
  );
  const firstSeen = yield* monsterFirstSeen;

  yield* Effect.all(
    [
      fill(
        NPCS_INDEX,
        pageOf(catalogNpcTable),
        () => Effect.succeed(firstSeen),
        catalogIndexes[NPCS_INDEX].toDocuments,
      ),
      fill(
        ITEMS_INDEX,
        pageOf(catalogItemTable),
        (items) => loadItemClassifications(database, items),
        catalogIndexes[ITEMS_INDEX].toDocuments,
      ),
    ],
    { concurrency: "unbounded", discard: true },
  );
  yield* completeTask("catalog.rebuild.swap", () =>
    meilisearch.swapIndexes(
      indexNames.map((indexName) => ({
        indexes: [indexName, rebuildIndexName(indexName)],
        rename: false,
      })),
    ),
  );
  yield* Effect.forEach(indexNames.map(rebuildIndexName), dropIndex, {
    concurrency: "unbounded",
    discard: true,
  });
  yield* Effect.log(`Done in ${formatDuration(startedAt)}`);
});

BunRuntime.runMain(
  rebuildProjection.pipe(
    Effect.provide([
      CatalogDatabase.layer.pipe(Layer.provide(PgClientLive)),
      CatalogConfig.layer,
    ]),
  ),
);
