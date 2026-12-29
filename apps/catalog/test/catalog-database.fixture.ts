import { makePostgresLayer } from "@lootlog/database";
import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from "@testcontainers/postgresql";
import { afterAll, beforeAll } from "bun:test";
import { Effect, Layer, ManagedRuntime, Redacted } from "effect";
import pg from "pg";
import { CatalogDatabase } from "#src/database/database";
import { migrateCatalogDatabase } from "#src/database/migrate";

export const setupCatalogDatabase = () => {
  let postgres: StartedPostgreSqlContainer;

  let pool: pg.Pool;

  let runtime: ManagedRuntime.ManagedRuntime<CatalogDatabase, unknown>;

  beforeAll(async () => {
    postgres = await new PostgreSqlContainer("postgres:18.7-alpine")
      .withDatabase("catalog")
      .withUsername("lootlog")
      .withPassword("lootlog")
      .withStartupTimeout(60_000)
      .start();
    pool = new pg.Pool({ connectionString: postgres.getConnectionUri() });

    const postgresLayer = makePostgresLayer({
      url: Redacted.make(postgres.getConnectionUri()),
    });

    await Effect.runPromise(
      migrateCatalogDatabase.pipe(Effect.provide(postgresLayer)),
    );
    runtime = ManagedRuntime.make(
      CatalogDatabase.layer.pipe(Layer.provide(postgresLayer)),
    );
  }, 90_000);

  afterAll(async () => {
    await runtime?.dispose();
    await pool?.end();
    await postgres?.stop();
  });

  return {
    get pool() {
      return pool;
    },
    get runtime() {
      return runtime;
    },
  };
};
