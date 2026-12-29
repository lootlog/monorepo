import { WrappedPvp, WrappedYearOfUser } from "@lootlog/schema/wrapped";
import { Schema } from "effect";
import { Rpc, RpcGroup } from "effect/rpc";
import { CallerAuth, RpcCallers } from "./callers.js";
import { RpcUnavailableError } from "./errors.js";

export const RpcBattlelogPageSize = Schema.Int.check(
  Schema.isGreaterThan(0),
  Schema.isLessThanOrEqualTo(50),
);

export const RpcBattlelogCharacter = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  world: Schema.String,
});

export const RpcAbyssSeason = Schema.Struct({
  id: Schema.String,
  startedAt: Schema.String,
  endedAt: Schema.String,
  totalBattles: Schema.Finite,
  wins: Schema.Finite,
  losses: Schema.Finite,
  winRate: Schema.Finite,
  peakRating: Schema.NullOr(Schema.Finite),
  totalRatingDelta: Schema.Finite,
});

export const RpcUserAbyssSummary = Schema.Struct({
  characters: Schema.Array(RpcBattlelogCharacter),
  selectedCharacterId: Schema.NullOr(Schema.String),
  latestRating: Schema.NullOr(Schema.Finite),
  latestBattleAt: Schema.NullOr(Schema.String),
  seasons: Schema.Array(RpcAbyssSeason),
});

export const RpcRecentBattle = Schema.Struct({
  id: Schema.String,
  createdAt: Schema.String,
  world: Schema.String,
  type: Schema.String,
  matchmaking: Schema.Boolean,
  unfinished: Schema.Boolean,
  public: Schema.Boolean,
  won: Schema.Boolean,
  honorPoints: Schema.Finite,
  rating: Schema.NullOr(Schema.Finite),
  ratingDelta: Schema.NullOr(Schema.Finite),
  userName: Schema.NullOr(Schema.String),
  opponents: Schema.Array(Schema.String),
});

export const RpcUserRecentBattles = Schema.Struct({
  battles: Schema.Array(RpcRecentBattle),
  hasNext: Schema.Boolean,
});

export const RpcOpponentRecord = Schema.Struct({
  opponentId: Schema.String,
  opponentName: Schema.String,
  opponentLvl: Schema.Finite,
  opponentProf: Schema.String,
  wins: Schema.Finite,
  losses: Schema.Finite,
  totalBattles: Schema.Finite,
  winRate: Schema.Finite,
  totalRatingDelta: Schema.NullOr(Schema.Finite),
  lastBattleDate: Schema.String,
  lastBattleResult: Schema.Literals(["won", "lost", "flee"]),
});

export const RpcUserOpponentRecords = Schema.Struct({
  records: Schema.Array(RpcOpponentRecord),
});

export class BattlelogRpcGroup extends RpcGroup.make(
  Rpc.make("userWrappedPvp", {
    payload: WrappedYearOfUser.fields,
    success: WrappedPvp,
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["api"]),
  Rpc.make("userAbyssSummary", {
    payload: {
      userId: Schema.NonEmptyString,
      characterId: Schema.optional(Schema.String),
      world: Schema.optional(Schema.String),
    },
    success: RpcUserAbyssSummary,
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["api"]),
  Rpc.make("userRecentBattles", {
    payload: {
      userId: Schema.NonEmptyString,
      characterId: Schema.optional(Schema.String),
      world: Schema.optional(Schema.String),
      matchmaking: Schema.optional(Schema.Boolean),
      size: Schema.optional(RpcBattlelogPageSize),
    },
    success: RpcUserRecentBattles,
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["api"]),
  Rpc.make("userOpponentRecords", {
    payload: {
      userId: Schema.NonEmptyString,
      search: Schema.String,
      characterId: Schema.optional(Schema.String),
      world: Schema.optional(Schema.String),
      size: Schema.optional(RpcBattlelogPageSize),
    },
    success: RpcUserOpponentRecords,
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["api"]),
).middleware(CallerAuth) {}
