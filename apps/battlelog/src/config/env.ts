import {
  type BaseServiceConfiguration,
  baseServiceConfig,
  redisUrlConfig,
} from "@lootlog/instrumentation/service-config";
import {
  Config,
  Context,
  Effect,
  Layer,
  type Option,
  type Redacted,
} from "effect";
import type { R2Config } from "#src/config/r2.config";

const DEFAULT_SERVICE_NAME = "battlelog-service";

export const battlelogDatabaseConfig = Config.all({
  url: Config.Redacted("POSTGRESQL_CONNECTION_URI"),
  applicationName: Config.String("SERVICE_NAME").pipe(
    Config.withDefault(DEFAULT_SERVICE_NAME),
  ),
});

export interface BattlelogConfiguration extends BaseServiceConfiguration {
  readonly rabbitmqUri: Redacted.Redacted<string>;
  readonly redisUrl: Redacted.Redacted<string>;
  readonly legacyBattleStorage: Option.Option<R2Config>;
}

const loadConfiguration = Effect.gen(function* () {
  const base = yield* baseServiceConfig(DEFAULT_SERVICE_NAME);

  return {
    ...base,
    rabbitmqUri: yield* Config.Redacted("RABBITMQ_URI"),
    redisUrl: yield* redisUrlConfig,
    legacyBattleStorage: yield* Config.option(
      Config.all({
        accessKeyId: Config.Redacted("R2_ACCESS_KEY_ID"),
        secretAccessKey: Config.Redacted("R2_SECRET_ACCESS_KEY"),
        endpoint: Config.String("R2_ENDPOINT"),
        region: Config.String("R2_REGION").pipe(Config.withDefault("auto")),
        bucketName: Config.String("R2_BUCKET_NAME"),
      }),
    ),
  } satisfies BattlelogConfiguration;
});

export class BattlelogConfig extends Context.Service<
  BattlelogConfig,
  BattlelogConfiguration
>()("@lootlog/battlelog/Config") {
  static readonly layer = Layer.effect(BattlelogConfig, loadConfiguration);
}
