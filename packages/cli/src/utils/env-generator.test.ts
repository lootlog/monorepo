import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { BunServices } from "@effect/platform-bun";
import { Effect } from "effect";
import { generate } from "../commands/env/generate.js";
import assert from "node:assert/strict";
import { describe, test } from "bun:test";
import type { EnvVariable } from "../types.js";
import {
  enhanceVariablesWithDerivedValues,
  extractSharedValues,
  generateEnvValues,
} from "./env-generator.js";

const envVariable = (key: string, value: string): EnvVariable => ({
  key,
  value,
  isComment: false,
  isEmpty: false,
  originalLine: `${key}=${value}`,
});

const sharedValues = new Map<string, string>([
  ["USERS_DB_USER", "users_user"],
  ["USERS_DB_PASSWORD", "users_password"],
  ["USERS_DB_NAME", "users_db"],
  ["LOOTLOG_DB_USER", "lootlog_user"],
  ["LOOTLOG_DB_PASSWORD", "lootlog_password"],
  ["LOOTLOG_DB_NAME", "lootlog_db"],
  ["BATTLE_LOG_DB_USER", "battlelog_user"],
  ["BATTLE_LOG_DB_PASSWORD", "battlelog_password"],
  ["BATTLE_LOG_DB_NAME", "battlelog_db"],
  ["ACTIVITY_LOG_DB_USER", "activity_user"],
  ["ACTIVITY_LOG_DB_PASSWORD", "activity_password"],
  ["ACTIVITY_LOG_DB_NAME", "activity_db"],
  ["RABBITMQ_DEFAULT_USER", "rabbit_user"],
  ["RABBITMQ_DEFAULT_PASS", "rabbit_password"],
  ["MEILISEARCH_MASTER_KEY", "meili_master_key"],
  ["REDIS_PASSWORD", "redis_password"],
]);

const getValue = (variables: EnvVariable[], key: string): string => {
  const variable = variables.find((item) => item.key === key);

  assert.ok(variable, `Missing ${key}`);

  return variable.value;
};

test("internal service credentials are generated once and reused by their callers", () => {
  const values = new Map<string, string>();

  for (const key of [
    "ACTIVITY_EVENT_SIGNATURE_SECRET",
    "CATALOG_SERVICE_TOKEN",
  ]) {
    const receiver = generateEnvValues([envVariable(key, "")], values);
    const caller = generateEnvValues([envVariable(key, "")], values);
    assert.ok(getValue(receiver, key).length >= 32);
    assert.equal(getValue(caller, key), getValue(receiver, key));
  }

  assert.notEqual(
    values.get("ACTIVITY_EVENT_SIGNATURE_SECRET"),
    values.get("CATALOG_SERVICE_TOKEN"),
  );
});

const assertDerivedAppValues = (): void => {
  const apiVariables = enhanceVariablesWithDerivedValues(
    [
      envVariable(
        "POSTGRESQL_CONNECTION_URI",
        "postgresql://user:password@localhost:5433/lootlog",
      ),
      envVariable("RABBITMQ_URI", "amqp://user:password@localhost:5672"),
      envVariable("REDIS_PASSWORD", "redis_password"),
    ],
    sharedValues,
    "apps/api",
  );

  assert.equal(
    getValue(apiVariables, "POSTGRESQL_CONNECTION_URI"),
    "postgresql://lootlog_user:lootlog_password@localhost:5433/lootlog_db",
  );
  assert.equal(
    getValue(apiVariables, "RABBITMQ_URI"),
    "amqp://rabbit_user:rabbit_password@localhost:5672",
  );
  assert.equal(getValue(apiVariables, "REDIS_PASSWORD"), "redis_password");

  const activityVariables = enhanceVariablesWithDerivedValues(
    [
      envVariable(
        "POSTGRESQL_CONNECTION_URI",
        "postgresql://user:password@localhost:5435/activity_log",
      ),
    ],
    sharedValues,
    "apps/activity",
  );

  assert.equal(
    getValue(activityVariables, "POSTGRESQL_CONNECTION_URI"),
    "postgresql://activity_user:activity_password@localhost:5435/activity_db",
  );

  const battlelogVariables = enhanceVariablesWithDerivedValues(
    [
      envVariable(
        "POSTGRESQL_CONNECTION_URI",
        "postgresql://user:password@localhost:5434/battle_log",
      ),
    ],
    sharedValues,
    "apps/battlelog",
  );

  assert.equal(
    getValue(battlelogVariables, "POSTGRESQL_CONNECTION_URI"),
    "postgresql://battlelog_user:battlelog_password@localhost:5434/battlelog_db",
  );
};

const assertAuthValues = (): void => {
  const authVariables = enhanceVariablesWithDerivedValues(
    [
      envVariable("POSTGRESQL_HOST", "localhost"),
      envVariable("POSTGRESQL_PORT", "5432"),
      envVariable("POSTGRESQL_USER", "user"),
      envVariable("POSTGRESQL_PASSWORD", "password"),
      envVariable("POSTGRESQL_DATABASE", "users"),
    ],
    sharedValues,
    "apps/auth",
  );

  assert.equal(getValue(authVariables, "POSTGRESQL_HOST"), "localhost");
  assert.equal(getValue(authVariables, "POSTGRESQL_PORT"), "5432");
  assert.equal(getValue(authVariables, "POSTGRESQL_USER"), "users_user");
  assert.equal(
    getValue(authVariables, "POSTGRESQL_PASSWORD"),
    "users_password",
  );
  assert.equal(getValue(authVariables, "POSTGRESQL_DATABASE"), "users_db");
};

const assertSearchValues = (): void => {
  const searchVariables = enhanceVariablesWithDerivedValues(
    [
      envVariable("MEILISEARCH_API_KEY", "meilisearch_master_key"),
      envVariable(
        "POSTGRESQL_CONNECTION_URI",
        "postgresql://user:password@localhost:5433/lootlog",
      ),
      envVariable("RABBITMQ_URI", "amqp://user:password@localhost:5672"),
    ],
    sharedValues,
    "apps/search",
  );

  assert.equal(
    getValue(searchVariables, "MEILISEARCH_API_KEY"),
    "meili_master_key",
  );
  assert.equal(
    getValue(searchVariables, "POSTGRESQL_CONNECTION_URI"),
    "postgresql://lootlog_user:lootlog_password@localhost:5433/lootlog_db",
  );
  assert.equal(
    getValue(searchVariables, "RABBITMQ_URI"),
    "amqp://rabbit_user:rabbit_password@localhost:5672",
  );
};

const assertGeneratedRootValuesCanBeReused = (): void => {
  const generatedRootVariables = generateEnvValues(
    [
      envVariable("USERS_DB_PASSWORD", "password"),
      envVariable("LOOTLOG_DB_PASSWORD", "password"),
      envVariable("BATTLE_LOG_DB_PASSWORD", "password"),
      envVariable("ACTIVITY_LOG_DB_PASSWORD", "password"),
      envVariable("RABBITMQ_DEFAULT_PASS", "rabbitmq_password"),
      envVariable("MEILISEARCH_MASTER_KEY", "meilisearch_master_key"),
      envVariable("REDIS_PASSWORD", "redis_password"),
    ],
    new Map(),
  );

  const extractedSharedValues = extractSharedValues(generatedRootVariables);

  assert.equal(
    extractedSharedValues.get("USERS_DB_PASSWORD"),
    getValue(generatedRootVariables, "USERS_DB_PASSWORD"),
  );
  assert.equal(
    extractedSharedValues.get("ACTIVITY_LOG_DB_PASSWORD"),
    getValue(generatedRootVariables, "ACTIVITY_LOG_DB_PASSWORD"),
  );
  assert.equal(
    extractedSharedValues.get("MEILISEARCH_MASTER_KEY"),
    getValue(generatedRootVariables, "MEILISEARCH_MASTER_KEY"),
  );
};

describe("environment value generation", () => {
  test("preserves configured values and only generates local credentials", () => {
    const original = [
      envVariable("PORT", "5432"),
      envVariable("HOST", "localhost"),
      envVariable("NODE_ENV", "local"),
      envVariable("DATABASE_URL", "postgresql://user:pass@localhost/db"),
      envVariable("DB_NAME", "lootlog"),
      envVariable("CUSTOM_VALUE", "your_value"),
      envVariable("DISCORD_CLIENT_SECRET", "external-secret"),
      envVariable("DISCORD_BOT_TOKEN", "external-token"),
      envVariable("REDIS_PASSWORD", "placeholder"),
      envVariable("LOCAL_PASSWORD", "placeholder"),
      envVariable("LOCAL_SECRET", "placeholder"),
    ];

    const generated = generateEnvValues(
      original,
      new Map([["REDIS_PASSWORD", ""]]),
    );

    assert.deepEqual(generated.slice(0, 8), original.slice(0, 8));
    assert.equal(getValue(generated, "REDIS_PASSWORD"), "");
    assert.match(getValue(generated, "LOCAL_PASSWORD"), /^[a-f0-9]{32}$/);
    assert.equal(
      Buffer.from(getValue(generated, "LOCAL_SECRET"), "base64").length,
      64,
    );
  });

  test("derives application connection values", assertDerivedAppValues);
  test("infers an unknown app's database before matching the default PostgreSQL port", () => {
    const variables = enhanceVariablesWithDerivedValues(
      [
        envVariable(
          "POSTGRESQL_CONNECTION_URI",
          "postgresql://user:password@localhost:5432/activity_log",
        ),
      ],
      sharedValues,
      "apps/custom",
    );

    assert.equal(
      getValue(variables, "POSTGRESQL_CONNECTION_URI"),
      "postgresql://activity_user:activity_password@localhost:5435/activity_db",
    );
  });
  test("infers an unknown app's catalog database from its port", () => {
    const variables = enhanceVariablesWithDerivedValues(
      [
        envVariable(
          "POSTGRESQL_CONNECTION_URI",
          "postgresql://user:password@localhost:5436/items",
        ),
      ],
      new Map([
        ...sharedValues,
        ["CATALOG_DB_USER", "catalog_user"],
        ["CATALOG_DB_PASSWORD", "catalog_password"],
        ["CATALOG_DB_NAME", "catalog_db"],
      ]),
      "apps/custom",
    );

    assert.equal(
      getValue(variables, "POSTGRESQL_CONNECTION_URI"),
      "postgresql://catalog_user:catalog_password@localhost:5436/catalog_db",
    );
  });
  test("derives Auth database values", assertAuthValues);
  test("derives Search integration values", assertSearchValues);
  test("reuses generated root values", assertGeneratedRootValuesCanBeReused);
});

const signatureKey = "ACTIVITY_EVENT_SIGNATURE_SECRET";

const withEnvFixture = async (run: (root: string) => Promise<void>) => {
  const root = mkdtempSync(join(tmpdir(), "lootlog-env-"));

  try {
    writeFileSync(join(root, ".env.example"), `${signatureKey}=placeholder\n`);

    for (const app of ["activity", "gateway"]) {
      mkdirSync(join(root, "apps", app), { recursive: true });
      writeFileSync(
        join(root, "apps", app, ".env.example"),
        `${signatureKey}=placeholder\n`,
      );
    }

    await run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
};

const autoOptions = {
  auto: true,
  interactive: false,
  skipExisting: false,
  force: false,
};

const skipExistingOptions = { ...autoOptions, skipExisting: true };

const runGenerate = (options: typeof autoOptions, root: string) =>
  Effect.runPromise(
    generate(options, root).pipe(Effect.provide(BunServices.layer)),
  );

const readSignatureEnv = (root: string, app: string) =>
  readFileSync(join(root, app, ".env"), "utf8");

describe("activity signing environment generation", () => {
  test("uses one generated secret in root, publisher and consumer", () =>
    withEnvFixture(async (root) => {
      await runGenerate(autoOptions, root);
      assert.equal(
        readSignatureEnv(root, "apps/activity"),
        readSignatureEnv(root, ""),
      );
      assert.equal(
        readSignatureEnv(root, "apps/gateway"),
        readSignatureEnv(root, ""),
      );
    }));

  test("shares a generated secret when skipped root predates the signing key", () =>
    withEnvFixture(async (root) => {
      writeFileSync(join(root, ".env"), "REDIS_PASSWORD=existing\n");
      await runGenerate(skipExistingOptions, root);
      assert.equal(
        readSignatureEnv(root, "apps/activity"),
        readSignatureEnv(root, "apps/gateway"),
      );
      assert.equal(readSignatureEnv(root, ""), "REDIS_PASSWORD=existing\n");
    }));

  test("reuses a skipped app secret before generating other apps", () =>
    withEnvFixture(async (root) => {
      writeFileSync(join(root, ".env"), "REDIS_PASSWORD=existing\n");
      const existing = `${signatureKey}=existing-signature-secret-at-least-32-characters\n`;
      writeFileSync(join(root, "apps/gateway/.env"), existing);
      await runGenerate(skipExistingOptions, root);
      assert.equal(readSignatureEnv(root, "apps/activity"), existing);
      assert.equal(readSignatureEnv(root, "apps/gateway"), existing);
    }));

  test("rejects inconsistent skipped secrets without leaking them or creating files", () =>
    withEnvFixture(async (root) => {
      writeFileSync(join(root, ".env"), `${signatureKey}=root-secret\n`);
      writeFileSync(
        join(root, "apps/gateway/.env"),
        `${signatureKey}=gateway-secret\n`,
      );
      await assert.rejects(
        runGenerate(skipExistingOptions, root),
        (cause: unknown) => {
          assert.ok(cause instanceof Error);
          assert.match(cause.message, /ACTIVITY_EVENT_SIGNATURE_SECRET/);
          assert.doesNotMatch(cause.message, /root-secret|gateway-secret/);

          return true;
        },
      );
      assert.throws(() => readSignatureEnv(root, "apps/activity"), /ENOENT/);
    }));
});
