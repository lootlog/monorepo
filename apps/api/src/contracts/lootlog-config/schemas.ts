import { ItemRaritySchema } from "@lootlog/schema/item-rarity";
import * as Schema from "effect/Schema";
import {
  FiniteNumber,
  PositiveSafeInteger,
} from "@lootlog/schema/http-scalars";
import { NpcTypeSchema } from "@lootlog/schema/npc-type";

const npcLootlogConfigFields = {
  id: FiniteNumber,
  npcType: NpcTypeSchema,
  allowedRarities: Schema.Array(ItemRaritySchema),
};

export const LootlogConfigResponse = Schema.NullOr(
  Schema.Struct({
    id: Schema.String,
    npcs: Schema.Array(Schema.Struct(npcLootlogConfigFields)),
  }),
).annotate({ identifier: "NullableLootlogConfigResponseDto" });

export type UpdateNpcLootlogConfigRequest =
  typeof UpdateNpcLootlogConfigRequest.Type;

export const UpdateNpcLootlogConfigRequest = Schema.Struct({
  allowedRarities: npcLootlogConfigFields.allowedRarities,
}).annotate({ identifier: "UpdateLootlogConfigNpcDto" });

export const NpcLootlogConfigResponse = Schema.Struct(
  npcLootlogConfigFields,
).annotate({ identifier: "LootlogConfigNpcResponseDto" });

export const LootlogConfigOrganizationPath = Schema.Struct({
  guildId: Schema.String,
});

export const NpcLootlogConfigPath = Schema.Struct({
  npcId: PositiveSafeInteger.annotate({ examples: [1] }),
  guildId: Schema.String,
});
