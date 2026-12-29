import { Effect, Layer } from "effect";
import { ApiDatabase } from "#src/database/drizzle/database";
import {
  PlatformFeaturesData,
  makePlatformFeatures,
} from "#src/platform-features/platform-features";

export const platformFeaturesData = Layer.effect(
  PlatformFeaturesData,
  Effect.map(ApiDatabase, makePlatformFeatures),
);
