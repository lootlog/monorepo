import { Effect, Schema } from "effect";
import {
  DateTimeString,
  PageSize,
  PositiveSafeInteger,
} from "@lootlog/schema/http-scalars";

const BattleLevel = PositiveSafeInteger.check(Schema.isLessThanOrEqualTo(1000));

export const BattlePaginationFields = {
  cursor: Schema.optionalKey(Schema.String),
  size: PageSize.annotate({ default: 20 }).pipe(
    Schema.withDecodingDefaultTypeKey(Effect.succeed(20)),
  ),
  sortOrder: Schema.Literals(["asc", "desc"])
    .annotate({ default: "desc" })
    .pipe(Schema.withDecodingDefaultTypeKey(Effect.succeed("desc"))),
  includeTotal: Schema.Boolean.pipe(
    Schema.withDecodingDefaultTypeKey(Effect.succeed(false)),
  ),
};

export type SortOrder = BattleListQuery["sortOrder"];

export const QueryBattlesSchema = Schema.Struct({
  ...BattlePaginationFields,
  world: Schema.optionalKey(Schema.String),
  type: Schema.optionalKey(Schema.Array(Schema.Literals(["solo", "group"]))),
  public: Schema.optionalKey(Schema.Boolean),
  characterId: Schema.optionalKey(Schema.Array(Schema.String)),
  search: Schema.optionalKey(Schema.String),
  result: Schema.optionalKey(
    Schema.Array(Schema.Literals(["won", "lost", "flee"])),
  ),
  ph: Schema.optionalKey(Schema.Boolean),
  matchmaking: Schema.optionalKey(Schema.Boolean),
  startDate: Schema.optionalKey(DateTimeString),
  endDate: Schema.optionalKey(DateTimeString),
  minLevel: Schema.optionalKey(BattleLevel),
  maxLevel: Schema.optionalKey(BattleLevel),
});

export type BattleListQuery = typeof QueryBattlesSchema.Type;
