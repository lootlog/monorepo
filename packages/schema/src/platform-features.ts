import { Schema } from "effect";
import { DateTimeString } from "./http-scalars.js";

export const PLATFORM_FEATURES = ["wrapped", "wrappedTitles"] as const;

export const PlatformFeature = Schema.Literals(PLATFORM_FEATURES);

export type PlatformFeature = typeof PlatformFeature.Type;

export const UserFeaturesResponse = Schema.Struct({
  features: Schema.Array(PlatformFeature),
}).annotate({ identifier: "UserFeaturesResponseDto" });

export type PlatformFeatureState = typeof PlatformFeatureState.Type;

export const PlatformFeatureState = Schema.Struct({
  feature: PlatformFeature,
  enabled: Schema.Boolean,
  changed: Schema.NullOr(
    Schema.Struct({ at: DateTimeString, operatorName: Schema.String }),
  ),
});

export type PlatformFeatureChange = typeof PlatformFeatureChange.Type;

export const PlatformFeatureChange = Schema.Struct({
  feature: PlatformFeature,
  enabled: Schema.Boolean,
});
