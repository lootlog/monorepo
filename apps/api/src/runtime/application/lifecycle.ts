import { Effect, Layer } from "effect";

export const ApiLifecycleLive: Layer.Layer<never> = Layer.effectDiscard(
  Effect.acquireRelease(
    Effect.logInfo("API runtime started").pipe(
      Effect.annotateLogs("service", "api"),
    ),
    () =>
      Effect.logInfo("API runtime stopping").pipe(
        Effect.annotateLogs("service", "api"),
      ),
  ),
);
