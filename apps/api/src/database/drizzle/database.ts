import { makePostgresLayer, postgresCodecs } from "@lootlog/database";
import { makeWithDefaults } from "drizzle-orm/effect-postgres";
import { PgClient } from "@effect/sql-pg";
import { Context, Effect, Layer } from "effect";
import { databaseUrlConfig } from "#src/config/api.config";

export type ApiDatabaseValue = Omit<
  Effect.Success<ReturnType<typeof makeWithDefaults>>,
  "$client"
>;

const PlanPerExecution = Context.Reference<boolean>(
  "@lootlog/api/PlanPerExecution",
  { defaultValue: () => false },
);

export const planPerExecution = <A, E, R>(query: Effect.Effect<A, E, R>) =>
  Effect.provideService(query, PlanPerExecution, true);

const choosePlan = <A, E>(
  prepared: Effect.Effect<A, E>,
  unprepared: Effect.Effect<A, E>,
) =>
  Effect.withFiber((fiber) =>
    fiber.getRef(PlanPerExecution) ? unprepared : prepared,
  );

const withPlanPerExecution = (client: PgClient.PgClient): PgClient.PgClient => {
  const unsafe: PgClient.PgClient["unsafe"] = (statementText, params) => {
    const statement = client.unsafe<never>(statementText, params);

    const { values, valuesUnprepared, withoutTransform, unprepared } =
      statement;

    return Object.defineProperties(statement, {
      values: { value: choosePlan(values, valuesUnprepared) },
      withoutTransform: { value: choosePlan(withoutTransform, unprepared) },
    });
  };

  return Object.create(client, { unsafe: { value: unsafe } });
};

export class ApiDatabase extends Context.Service<
  ApiDatabase,
  ApiDatabaseValue
>()("@lootlog/api/ApiDatabase") {
  static readonly layer = Layer.effect(
    ApiDatabase,
    Effect.flatMap(PgClient.PgClient, (client) =>
      makeWithDefaults({ codecs: postgresCodecs }).pipe(
        Effect.provideService(PgClient.PgClient, withPlanPerExecution(client)),
      ),
    ),
  );
}

const PgClientLive = Layer.unwrap(
  databaseUrlConfig.pipe(
    Effect.map((url) =>
      makePostgresLayer({
        url,
        applicationName: "lootlog-api",
        startupParameters: { timezone: "UTC" },
      }),
    ),
  ),
);

export const ApiDatabaseLive = ApiDatabase.layer.pipe(
  Layer.provideMerge(PgClientLive),
);
