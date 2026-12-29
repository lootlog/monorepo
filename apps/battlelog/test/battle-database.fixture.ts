import {
  PostgreSqlContainer,
  type StartedPostgreSqlContainer,
} from "@testcontainers/postgresql";
import { afterAll, beforeAll } from "bun:test";
import pg from "pg";

export const setupBattleDatabase = () => {
  let postgres: StartedPostgreSqlContainer;

  let pool: pg.Pool;

  beforeAll(async () => {
    postgres = await new PostgreSqlContainer(
      "timescale/timescaledb:2.32.0-pg18",
    ).start();
    pool = new pg.Pool({ connectionString: postgres.getConnectionUri() });

    const child = Bun.spawn(["bun", "src/database/migrate.ts"], {
      cwd: new URL("../", import.meta.url).pathname,
      env: {
        ...process.env,
        POSTGRESQL_CONNECTION_URI: postgres.getConnectionUri(),
      },
      stdout: "pipe",
      stderr: "pipe",
    });

    const [exit, stdout, stderr] = await Promise.all([
      child.exited,
      new Response(child.stdout).text(),
      new Response(child.stderr).text(),
    ]);

    if (exit !== 0) throw new Error(`Migration failed: ${stdout}\n${stderr}`);
  }, 60_000);

  afterAll(async () => {
    await pool?.end();
    await postgres?.stop();
  });

  return {
    get postgres() {
      return postgres;
    },
    get pool() {
      return pool;
    },
  };
};
