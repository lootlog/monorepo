import { Schema } from "effect";

export const UpdateBattleSchema = Schema.Struct({
  public: Schema.Boolean,
}).annotate({ identifier: "UpdateBattleDto" });

export type BattleUpdate = typeof UpdateBattleSchema.Type;
