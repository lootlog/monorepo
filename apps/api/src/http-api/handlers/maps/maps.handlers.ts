import { requestScopedIdentity } from "#src/runtime/auth/forward-auth-identity";
import { Effect } from "effect";
import { GameMapsResponse } from "#src/contracts/maps/schemas";
import {
  PublicSystemData,
  decode,
  toPublicSystemHttpResponse,
} from "../../access/public-system.access.js";
import { HttpApiBuilder } from "effect/http-api";
import { LootlogApi } from "../../lootlog-api.js";

export const getMaps = Effect.fn("getMaps")(function* () {
  const data = yield* PublicSystemData;

  return yield* decode(GameMapsResponse, yield* data.getMaps);
});

export const MapsHandlers = HttpApiBuilder.group(
  LootlogApi,
  "maps",
  (handlers) =>
    handlers
      .handle("getWorldAtlas", () =>
        toPublicSystemHttpResponse(
          Effect.flatMap(PublicSystemData, (data) => data.worldMap.atlas),
        ),
      )
      .handle("getWorldMap", ({ query }) =>
        toPublicSystemHttpResponse(
          Effect.flatMap(PublicSystemData, (data) => data.worldMap.read(query)),
        ),
      )
      .handle("reportWorldMap", ({ payload }) =>
        toPublicSystemHttpResponse(
          Effect.gen(function* () {
            const actor = yield* requestScopedIdentity;
            const data = yield* PublicSystemData;

            return yield* data.worldMap.report(payload, actor.userId);
          }),
        ),
      )
      .handle("getMaps", () => toPublicSystemHttpResponse(getMaps())),
);
