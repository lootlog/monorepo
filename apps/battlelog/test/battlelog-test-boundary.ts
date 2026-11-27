import {
  httpServerMetrics,
  httpServerRouteMetrics,
} from "@lootlog/instrumentation";
import { Effect, Layer } from "effect";
import { HttpRouter, HttpServer } from "effect/http";
import { BattlelogApplication } from "../src/battlelog-application.js";
import type { BattlelogOperations } from "../src/battles/battlelog-operations.js";
import { BattlelogRoutes } from "../src/http/battlelog-http.js";

export const makeBattlelogTestBoundary = (
  testOperations: BattlelogOperations,
) => {
  const boundary = HttpRouter.toWebHandler(
    BattlelogRoutes.pipe(
      Layer.provide(httpServerRouteMetrics),
      Layer.provideMerge(
        Layer.succeed(
          BattlelogApplication,
          BattlelogApplication.of({
            operations: testOperations,
            wrappedPvp: () => Effect.die("The HTTP boundary serves no RPC"),
            port: 0,
          }),
        ),
      ),
      Layer.provide(HttpServer.layerServices),
    ),
    { middleware: httpServerMetrics },
  );

  return {
    dispose: boundary.dispose,
    handler: boundary.handler,
  };
};
