import { BattlePagination } from "../shared.js";
import { BattleResponseSchemas } from "#src/battles/catalog/battle-response";
import { Schema, Struct } from "effect";
import {
  battleListColumns,
  battleListWarriorColumns,
} from "#src/battles/catalog/battle-list-columns";
import { FiniteNumber } from "@lootlog/schema/http-scalars";

export type BattlesListResponseDto = typeof BattlesListResponseDto.Type;

export const BattlesListResponseDto = Schema.Struct({
  battles: Schema.Array(
    Schema.Struct({
      ...Struct.pick(
        BattleResponseSchemas.battle.fields,
        Struct.keys(battleListColumns),
      ),
      warriors: Schema.Array(
        BattleResponseSchemas.warrior.mapFields(
          Struct.pick(Struct.keys(battleListWarriorColumns)),
        ),
      ),
    }),
  ),
  pagination: BattlePagination,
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
