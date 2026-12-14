import { configureMeilisearchIndexes } from "@lootlog/meilisearch/index-settings";
import type { SearchOperationFailure } from "@lootlog/meilisearch/operation-failure";
import { Context, Effect, Layer, Redacted } from "effect";
import { Meilisearch } from "meilisearch";
import { makeCatalogModule } from "#src/catalog/catalog.service";
import { CatalogConfig } from "#src/config/catalog-config";
import {
  type CatalogWriteFailure,
  makeCatalogStore,
} from "#src/database/catalog-store";
import type { EffectDrizzleQueryError } from "drizzle-orm/effect-core";
import { CatalogDatabase } from "#src/database/database";
import {
  type ItemClassificationModule,
  makeItemClassificationModule,
} from "#src/items/item-classification";
import {
  type IndexItemsCommand,
  type ItemRevisionsCommand,
  makeItemsModule,
  type MonsterDropsCommand,
} from "#src/items/items.service";
import {
  type IndexNpcsCommand,
  makeNpcsModule,
  type MonsterLocationsCommand,
} from "#src/npcs/npcs.service";
import { catalogIndexSettings } from "#src/projection/catalog-indexes";
import type {
  CatalogControllerGetEventsQuery,
  CatalogControllerGetIndexQuery,
  CatalogControllerGetItemsQuery,
  CatalogControllerGetNpcsQuery,
  CatalogEventsResponseDto_Output,
  CatalogIndexResponseDto_Output,
  CatalogItemsResponseDto_Output,
  CatalogNpcsResponseDto_Output,
} from "./contracts/catalog/schemas.js";

type CatalogReadFailure = SearchOperationFailure | EffectDrizzleQueryError;

export interface CatalogOperationsValue {
  readonly catalogItems: (
    query: CatalogControllerGetItemsQuery,
  ) => Effect.Effect<CatalogItemsResponseDto_Output, CatalogReadFailure>;
  readonly catalogNpcs: (
    query: CatalogControllerGetNpcsQuery,
  ) => Effect.Effect<CatalogNpcsResponseDto_Output, CatalogReadFailure>;
  readonly catalogEvents: (
    query: CatalogControllerGetEventsQuery,
  ) => Effect.Effect<CatalogEventsResponseDto_Output, CatalogReadFailure>;
  readonly catalogIndex: (
    query: CatalogControllerGetIndexQuery,
  ) => Effect.Effect<CatalogIndexResponseDto_Output, CatalogReadFailure>;
  readonly indexItems: (
    data: IndexItemsCommand,
  ) => Effect.Effect<void, CatalogWriteFailure>;
  readonly setMonsterDrops: (
    data: MonsterDropsCommand,
  ) => Effect.Effect<void, CatalogWriteFailure>;
  readonly setItemRevisions: (
    data: ItemRevisionsCommand,
  ) => Effect.Effect<void, CatalogWriteFailure>;
  readonly indexNpcs: (
    data: IndexNpcsCommand,
  ) => Effect.Effect<void, CatalogWriteFailure>;
  readonly setNpcLocations: (
    data: MonsterLocationsCommand,
  ) => Effect.Effect<void, CatalogWriteFailure>;
  readonly updateItemClassification: ItemClassificationModule["updateItem"];
}

export class CatalogOperations extends Context.Service<
  CatalogOperations,
  CatalogOperationsValue
>()("@lootlog/catalog/CatalogOperations") {
  static readonly layer = Layer.effect(
    CatalogOperations,
    Effect.gen(function* () {
      const config = yield* CatalogConfig;
      const database = yield* CatalogDatabase;

      const meilisearch = new Meilisearch({
        host: config.meilisearchHost,
        apiKey: Redacted.value(config.meilisearchApiKey),
      });

      const { read, write } = makeCatalogStore(database, meilisearch);

      const items = makeItemsModule(write);
      const npcs = makeNpcsModule(write);
      const catalog = makeCatalogModule(meilisearch, read);
      const classification = makeItemClassificationModule(write);

      yield* configureMeilisearchIndexes(meilisearch, catalogIndexSettings);

      return CatalogOperations.of({
        catalogItems: catalog.getItems,
        catalogNpcs: catalog.getNpcs,
        catalogEvents: catalog.getEvents,
        catalogIndex: catalog.getIndex,
        indexItems: items.indexItems,
        setMonsterDrops: items.setMonsterDrops,
        setItemRevisions: items.setItemRevisions,
        indexNpcs: npcs.indexNpcs,
        setNpcLocations: npcs.setLocations,
        updateItemClassification: classification.updateItem,
      });
    }),
  );
}
