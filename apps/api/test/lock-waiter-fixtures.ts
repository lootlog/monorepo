import { waitFor } from "@lootlog/database/wait-for";
import { Schema } from "effect";
import type { Client } from "pg";

const decodeCount = Schema.decodeUnknownSync(
  Schema.Tuple([Schema.Struct({ count: Schema.Finite })]),
);

export const waitForLockWaiters = (
  client: Client,
  relation: string,
  count: number,
) =>
  waitFor(async () => {
    await client.query("SELECT pg_stat_clear_snapshot()");

    const { rows } = await client.query(
      `SELECT count(*)::int AS count FROM pg_stat_activity
      WHERE datname = current_database() AND pid <> pg_backend_pid()
        AND wait_event_type = 'Lock' AND strpos(query, $1) > 0`,
      [relation],
    );

    return decodeCount(rows)[0].count >= count;
  });
