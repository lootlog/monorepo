import {
  BattleListMeta,
  BattleResponseFields,
  BattlePagination,
} from "../shared.js";
import * as Schema from "effect/Schema";
import { FiniteNumber } from "@lootlog/schema/http-scalars";

export type BattlesListResponseDto = typeof BattlesListResponseDto.Type;

export const BattlesListResponseDto = Schema.Struct({
  battles: Schema.Array(Schema.Struct(BattleResponseFields)),
  pagination: BattlePagination,
  meta: BattleListMeta,
}).annotate({ identifier: "BattlesListResponseDto" });

export type BattleCharactersResponseDto =
  typeof BattleCharactersResponseDto.Type;

export const BattleCharactersResponseDto = Schema.Struct({
  characters: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      world: Schema.String,
      icon: Schema.String,
      lvl: Schema.NullOr(FiniteNumber),
      prof: Schema.NullOr(Schema.String),
    }),
  ),
}).annotate({ identifier: "BattleCharactersResponseDto" });
