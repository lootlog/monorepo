import * as Schema from "effect/Schema";
import { FiniteNumber, PageSize } from "@lootlog/schema/http-scalars";

export type PlayerHitDto_Output = typeof PlayerHitDto_Output.Type;

export const PlayerHitDto_Output = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  lvl: FiniteNumber,
  prof: Schema.String,
  icon: Schema.String,
  characterId: FiniteNumber,
  accountId: FiniteNumber,
  world: Schema.String,
}).annotate({
  identifier: "PlayerHitDto_Output",
});

export type SearchPlayersQuery = typeof SearchPlayersQuery.Type;

export const SearchPlayersQuery = Schema.Struct({
  limit: Schema.optionalKey(PageSize.annotate({ default: 10 })),
  search: Schema.optionalKey(
    Schema.Union([Schema.String, Schema.Array(Schema.String)]),
  ),
  world: Schema.optionalKey(Schema.String),
});

export type SearchPlayers200 = typeof SearchPlayers200.Type;

export const SearchPlayers200 = Schema.Array(PlayerHitDto_Output);
