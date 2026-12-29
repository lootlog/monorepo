import { Schema } from "effect";
import { NpcRoutingDataSchema } from "./npc-routing.js";

const GuildLootEventNpcSchema = Schema.Struct({
  lvl: Schema.optionalKey(Schema.NullOr(Schema.Finite)),
  ...NpcRoutingDataSchema.fields,
});

export type GuildLootEventNpc = typeof GuildLootEventNpcSchema.Type;

export const GuildLootCreatedEventV2Schema = Schema.Struct({
  version: Schema.Literal(2),
  guildId: Schema.NonEmptyString,
  lootId: Schema.Int,
  npcs: Schema.Array(GuildLootEventNpcSchema),
});

export type GuildLootCreatedEventV2 = typeof GuildLootCreatedEventV2Schema.Type;
