import { Effect } from "effect";
import sharp from "sharp";
import { renderWrappedCardSvg } from "./wrapped-card-svg.js";
import type { SharedWrapped } from "./user-wrapped-operations.js";

const CACHE_TTL_SECONDS = 3600;

const CACHE_VERSION = "v1";

export interface WrappedCardCache {
  readonly get: (key: string) => Effect.Effect<string | null, unknown>;
  readonly set: (
    key: string,
    value: string,
    ttl: number,
  ) => Effect.Effect<unknown, unknown>;
}

const cacheKey = (token: string, shared: SharedWrapped) =>
  `wrapped-card:${CACHE_VERSION}:${token}:${shared.style ?? "default"}:${shared.computedAt.getTime()}`;

const renderWrappedCard = (shared: SharedWrapped) =>
  Effect.tryPromise(() =>
    sharp(Buffer.from(renderWrappedCardSvg(shared.payload, shared.style)))
      .png()
      .toBuffer(),
  );

export const makeWrappedCard = <E>(options: {
  readonly read: (token: string) => Effect.Effect<SharedWrapped, E>;
  readonly cache: WrappedCardCache;
}) =>
  Effect.fn("wrapped.card")(function* (token: string) {
    const shared = yield* options.read(token);
    const key = cacheKey(token, shared);

    const cached = yield* options.cache
      .get(key)
      .pipe(Effect.orElseSucceed(() => null));

    if (cached) return Buffer.from(cached, "base64");
    const image = yield* renderWrappedCard(shared);

    yield* Effect.ignore(
      options.cache.set(key, image.toString("base64"), CACHE_TTL_SECONDS),
    );

    return image;
  });
