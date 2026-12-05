import { BattlelogRpcGroup } from "@lootlog/rpc/battlelog";
import { RpcUnavailableError } from "@lootlog/rpc/errors";
import { serviceRpcServer } from "@lootlog/rpc/server";
import { Effect, Layer } from "effect";
import { BattlelogApplication } from "#src/battlelog-application";
import { BattlelogConfig } from "#src/config/env";

const BattlelogRpcHandlers = BattlelogRpcGroup.toLayer(
  Effect.gen(function* () {
    const { wrappedPvp } = yield* BattlelogApplication;

    return BattlelogRpcGroup.of({
      userWrappedPvp: (year) =>
        wrappedPvp(year).pipe(
          Effect.tapCause((cause) =>
            Effect.logWarning("Wrapped PvP summary failed", cause),
          ),
          Effect.catchCause(() =>
            Effect.fail(
              new RpcUnavailableError({
                message: "Wrapped PvP summary unavailable",
              }),
            ),
          ),
        ),
    });
  }),
);

export const BattlelogRpcServer = Layer.unwrap(
  Effect.map(BattlelogConfig, ({ rpc }) =>
    serviceRpcServer({
      group: BattlelogRpcGroup,
      handlers: BattlelogRpcHandlers,
      callerTokens: rpc.callerTokens,
      port: rpc.port,
      spanPrefix: "battlelog.rpc",
    }),
  ),
).pipe(Layer.provide(BattlelogConfig.layer));
