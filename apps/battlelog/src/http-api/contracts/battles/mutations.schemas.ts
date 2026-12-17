import * as Schema from "effect/Schema";

export type BattleDeletedResponseDto = typeof BattleDeletedResponseDto.Type;

export const BattleDeletedResponseDto = Schema.Struct({
  message: Schema.String,
}).annotate({ identifier: "BattleDeletedResponseDto" });

export type UpdateBattleDto = typeof UpdateBattleDto.Type;

export const UpdateBattleDto = Schema.Struct({
  public: Schema.Boolean,
}).annotate({ identifier: "UpdateBattleDto" });
