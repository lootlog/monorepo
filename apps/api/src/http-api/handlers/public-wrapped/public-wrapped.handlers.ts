import { Effect } from "effect";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import { HttpApiBuilder } from "effect/http-api";
import {
  PublicSystemData,
  toPublicSystemHttpResponse,
} from "../../access/public-system.access.js";
import { LootlogApi } from "../../lootlog-api.js";

const getSharedWrapped = Effect.fn("PublicWrappedControllerGetSharedWrapped")(
  function* (token: string) {
    const data = yield* PublicSystemData;

    return yield* data.getSharedWrapped(token);
  },
);

const getSharedWrappedCard = Effect.fn(
  "PublicWrappedControllerGetSharedWrappedCard",
)(function* (token: string) {
  const data = yield* PublicSystemData;
  const image = yield* data.getWrappedCard(token);

  return HttpServerResponse.uint8Array(image, {
    status: 200,
    contentType: "image/png",
    headers: { "Cache-Control": data.cardCacheControl },
  });
});

export const PublicWrappedHandlers = HttpApiBuilder.group(
  LootlogApi,
  "public-wrapped",
  (handlers) =>
    handlers
      .handle("PublicWrappedControllerGetSharedWrapped", ({ params }) =>
        toPublicSystemHttpResponse(getSharedWrapped(params.token)),
      )
      .handleRaw("PublicWrappedControllerGetSharedWrappedCard", ({ params }) =>
        toPublicSystemHttpResponse(getSharedWrappedCard(params.token)),
      ),
);
