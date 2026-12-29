import {
  CreateBattleMatchSummarySchema,
  CreateBattlePartyEventSchema,
} from "#src/battles/submission/create-battle";
import * as Schema from "effect/Schema";
import { FiniteNumber } from "@lootlog/schema/http-scalars";

export type CreateBattleDto = typeof CreateBattleDto.Type;

export const CreateBattleDto = Schema.Struct({
  accountId: Schema.String,
  characterId: Schema.String,
  submissionId: Schema.optionalKey(
    Schema.String.check(
      Schema.isMinLength(1).annotate({
        expected: "a value with a length of at least 1",
      }),
    ).check(
      Schema.isMaxLength(128).annotate({
        expected: "a value with a length of at most 128",
      }),
    ),
  ),
  world: Schema.String,
  matchmaking: Schema.optionalKey(Schema.Boolean),
  events: Schema.Array(
    Schema.Struct({
      party: Schema.optionalKey(CreateBattlePartyEventSchema),
      f: Schema.Struct({
        m: Schema.optionalKey(Schema.Array(Schema.String)),
        endBattle: Schema.optionalKey(FiniteNumber),
        init: Schema.optionalKey(Schema.String),
        auto: Schema.optionalKey(Schema.String),
        battleground: Schema.optionalKey(Schema.String),
        w: Schema.optionalKey(
          Schema.Record(
            Schema.String,
            Schema.Struct({
              originalId: FiniteNumber,
              name: Schema.String,
              lvl: FiniteNumber,
              prof: Schema.String,
              icon: Schema.String,
              team: FiniteNumber,
            }),
          ),
        ),
      }),
      ev: Schema.optionalKey(FiniteNumber),
      match_summary: Schema.optionalKey(CreateBattleMatchSummarySchema),
      matchmaking_state: Schema.optionalKey(FiniteNumber),
    }),
  ).check(
    Schema.isMinLength(1).annotate({
      expected: "a value with a length of at least 1",
    }),
  ),
}).annotate({ identifier: "CreateBattleDto" });

export type BattleCreatedResponseDto = typeof BattleCreatedResponseDto.Type;

export const BattleCreatedResponseDto = Schema.Struct({
  battleId: Schema.String,
}).annotate({ identifier: "BattleCreatedResponseDto" });
