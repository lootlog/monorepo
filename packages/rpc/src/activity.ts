import { Schema } from "effect";
import { WrappedOnline, WrappedYearOfUser } from "@lootlog/schema/wrapped";
import { Rpc, RpcGroup } from "effect/rpc";
import { CallerAuth, RpcCallers } from "./callers.js";
import { RpcUnavailableError } from "./errors.js";

export class ActivityRpcGroup extends RpcGroup.make(
  Rpc.make("confirmEventPresence", {
    payload: {
      world: Schema.NonEmptyString,
      at: Schema.Int,
      userIds: Schema.Array(Schema.NonEmptyString).check(
        Schema.isMaxLength(500),
      ),
    },
    success: Schema.Array(Schema.String),
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["api"]),
  Rpc.make("userWrappedOnline", {
    payload: WrappedYearOfUser.fields,
    success: WrappedOnline,
    error: RpcUnavailableError,
  }).annotate(RpcCallers, ["api"]),
).middleware(CallerAuth) {}
