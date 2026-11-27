import { ActivityRpcGroup } from "@lootlog/rpc/activity";
import { RpcUnavailableError } from "@lootlog/rpc/errors";
import { serviceRpcServer } from "@lootlog/rpc/server";
import { Effect, Layer } from "effect";
import { ActivityConfig } from "#src/config/activity-config";
import { OnlineRepository } from "#src/online/online-repository";

const ActivityRpcHandlers = ActivityRpcGroup.toLayer(
  Effect.gen(function* () {
    const online = yield* OnlineRepository;

    return ActivityRpcGroup.of({
      userWrappedOnline: (range) =>
        online.wrapped(range).pipe(
          Effect.tapError((error) =>
            Effect.logError("Wrapped online summary failed", error),
          ),
          Effect.mapError(
            () =>
              new RpcUnavailableError({
                message: "Online summary unavailable",
              }),
          ),
        ),
    });
  }),
);

export const ActivityRpcServer = Layer.unwrap(
  Effect.map(ActivityConfig, ({ rpc }) =>
    serviceRpcServer({
      group: ActivityRpcGroup,
      handlers: ActivityRpcHandlers,
      callerTokens: rpc.callerTokens,
      port: rpc.port,
      spanPrefix: "activity.rpc",
    }),
  ),
);
