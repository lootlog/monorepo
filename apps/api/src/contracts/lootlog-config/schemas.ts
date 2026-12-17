import * as Schema from "effect/Schema";
import {
  FiniteNumber,
  PositiveSafeInteger,
} from "@lootlog/schema/http-scalars";
import { NpcTypeSchema } from "@lootlog/schema/npc-type";

const npcLootlogConfigFields = {
  id: FiniteNumber,
  npcType: NpcTypeSchema,
  allowedRarities: Schema.Array(
    Schema.Literals(["UNIQUE", "HEROIC", "LEGENDARY", "UPGRADED"]),
  ),
};

export type LootlogConfigResponse = typeof LootlogConfigResponse.Type;

export const LootlogConfigResponse = Schema.Union([
  Schema.Struct({
    id: Schema.String,
    npcs: Schema.Array(Schema.Struct(npcLootlogConfigFields)),
  }),
  Schema.Null,
]).annotate({ identifier: "NullableLootlogConfigResponseDto" });

export type UpdateNpcLootlogConfigRequest =
  typeof UpdateNpcLootlogConfigRequest.Type;

export const UpdateNpcLootlogConfigRequest = Schema.Struct({
  allowedRarities: Schema.Array(
    Schema.Literals(["UNIQUE", "HEROIC", "LEGENDARY", "UPGRADED"]),
  ),
}).annotate({ identifier: "UpdateLootlogConfigNpcDto" });

export type NpcLootlogConfigResponse = typeof NpcLootlogConfigResponse.Type;

export const NpcLootlogConfigResponse = Schema.Struct(
  npcLootlogConfigFields,
).annotate({ identifier: "LootlogConfigNpcResponseDto" });

export type LootlogConfigOrganizationPath =
  typeof LootlogConfigOrganizationPath.Type;

export const LootlogConfigOrganizationPath = Schema.Struct({
  guildId: Schema.String,
});

export type NpcLootlogConfigPath = typeof NpcLootlogConfigPath.Type;

export const NpcLootlogConfigPath = Schema.Struct({
  npcId: PositiveSafeInteger.annotate({ examples: [1] }),
  guildId: Schema.String,
});
