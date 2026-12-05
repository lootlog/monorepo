import { Effect, Layer } from "effect";
import { ApiDatabase } from "#src/database/drizzle/database";
import {
  PlatformFeaturesData,
  makePlatformFeatures,
} from "#src/platform-features/platform-features";
import { LootlogAdminDirectory } from "#src/runtime/features/platform-role-directories";

export const platformFeaturesData = Layer.effect(
  PlatformFeaturesData,
  Effect.gen(function* () {
    return makePlatformFeatures(
      yield* ApiDatabase,
      yield* LootlogAdminDirectory,
    );
  }),
).pipe(Layer.provide(LootlogAdminDirectory.layer));
