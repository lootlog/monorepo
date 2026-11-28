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
import type { RoleHolders } from "#src/platform-roles/role-holders";

type FeatureOperator = {
  readonly operatorUserId: string;
  readonly operatorName: string;
};

export const featuresAvailable = (
  enabled: ReadonlySet<string>,
  isAdministrator: boolean,
): ReadonlyArray<PlatformFeature> =>
  PLATFORM_FEATURES.filter(
    (feature) => isAdministrator || enabled.has(feature),
  );

export const makePlatformFeatures = (
  database: typeof ApiDatabase.Service,
  admins: Pick<RoleHolders, "has">,
) => {
  const enabledFeatures = database
    .select({ feature: platformFeatureTable.feature })
    .from(platformFeatureTable)
    .where(eq(platformFeatureTable.enabled, true))
    .pipe(Effect.map((rows) => new Set(rows.map(({ feature }) => feature))));

  const availableTo = (userId: string | null) =>
    Effect.map(enabledFeatures, (enabled) =>
      featuresAvailable(enabled, userId !== null && admins.has(userId)),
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
    availableTo,
    require: (feature: PlatformFeature, userId: string | null) =>
      Effect.flatMap(availableTo(userId), (features) =>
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
