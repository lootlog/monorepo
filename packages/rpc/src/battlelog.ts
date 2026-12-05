import { WrappedPvp, WrappedYearOfUser } from "@lootlog/schema/wrapped";
import { Rpc, RpcGroup } from "effect/rpc";
import { CallerAuth, RpcCallers } from "./callers.js";
import { RpcUnavailableError } from "./errors.js";

export class BattlelogRpcGroup extends RpcGroup.make(
  Rpc.make("userWrappedPvp", {
    payload: WrappedYearOfUser.fields,
    success: WrappedPvp,
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["api"]),
).middleware(CallerAuth) {}
