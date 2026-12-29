import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import {
  PLATFORM_FEATURES,
  type PlatformFeature,
  type PlatformFeatureChange,
  type PlatformFeatureState,
} from "@lootlog/schema/platform-features";
import { eq } from "drizzle-orm";
import { Clock, Context, Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import { platformFeatureTable } from "#src/database/drizzle/platform.schema";

type FeatureOperator = {
  readonly operatorUserId: string;
  readonly operatorName: string;
};

export const makePlatformFeatures = (database: typeof ApiDatabase.Service) => {
  const enabled = database
    .select({ feature: platformFeatureTable.feature })
    .from(platformFeatureTable)
    .where(eq(platformFeatureTable.enabled, true))
    .pipe(
      Effect.map((rows) => {
        const active = new Set(rows.map((row) => row.feature));

        return PLATFORM_FEATURES.filter((feature) => active.has(feature));
      }),
    );

  return {
    states: database
      .select()
      .from(platformFeatureTable)
      .pipe(
        Effect.map((stored) =>
          PLATFORM_FEATURES.map((feature): PlatformFeatureState => {
            const row = stored.find((entry) => entry.feature === feature);

            return {
              feature,
              enabled: row?.enabled ?? false,
              changed: row
                ? {
                    at: row.updatedAt.toISOString(),
                    operatorName: row.updatedByName,
                  }
                : null,
            };
          }),
        ),
      ),
    set: (operator: FeatureOperator, change: PlatformFeatureChange) =>
      Effect.gen(function* () {
        const state = {
          enabled: change.enabled,
          updatedByUserId: operator.operatorUserId,
          updatedByName: operator.operatorName,
          updatedAt: new Date(yield* Clock.currentTimeMillis),
        };

        yield* database
          .insert(platformFeatureTable)
          .values({ feature: change.feature, ...state })
          .onConflictDoUpdate({
            target: platformFeatureTable.feature,
            set: state,
          });
      }),
    enabled,
    require: (feature: PlatformFeature) =>
      Effect.flatMap(enabled, (features) =>
        features.includes(feature)
          ? Effect.void
          : Effect.fail(new ResourceNotFoundError("Feature not available")),
      ),
  };
};

export class PlatformFeaturesData extends Context.Service<
  PlatformFeaturesData,
  ReturnType<typeof makePlatformFeatures>
>()("@lootlog/api/platform-features/PlatformFeaturesData") {}
