import * as Schema from "effect/Schema";
import { GameVersionSchema } from "@lootlog/schema/game-version";
import { PositiveSafeInteger } from "@lootlog/schema/http-scalars";

export const CatalogItemClassificationParams = Schema.Struct({
  gameVersion: GameVersionSchema,
  itemId: PositiveSafeInteger,
});

export type CatalogItemClassificationParams =
  typeof CatalogItemClassificationParams.Type;

export const UpdateCatalogItemClassificationRequest = Schema.Struct({
  event: Schema.Boolean.annotate({
    description:
      "Whether the item comes from an event. An item the game labels with its event stays an event item.",
  }),
  retired: Schema.Boolean.annotate({
    description: "Whether players can no longer get the item.",
  }),
}).annotate({ identifier: "UpdateCatalogItemClassificationRequest" });

export type UpdateCatalogItemClassificationRequest =
  typeof UpdateCatalogItemClassificationRequest.Type;

export const CatalogItemClassificationDto_Output = Schema.Struct({
  gameVersion: GameVersionSchema,
  itemId: PositiveSafeInteger,
  event: Schema.Boolean.annotate({
    description:
      "Whether the catalog now lists the item as an event item, by its classification or by the game's own event label.",
  }),
  retired: Schema.Boolean.annotate({
    description: "Whether the catalog now lists the item as retired.",
  }),
}).annotate({
  description: "An item's classification as the catalog now lists it",
  identifier: "CatalogItemClassificationDto_Output",
});

export type CatalogItemClassificationDto_Output =
  typeof CatalogItemClassificationDto_Output.Type;
