# Battlelog database migrations

Maintain `src/database/schema.ts` directly. Run `bun run db:generate` to derive
SQL migrations and Drizzle snapshots from it, review the artifacts, then apply
them with `bun run db:migrate:deploy`. Keep historical SQL and snapshots;
database introspection must not overwrite the source schema. The deploy command
initializes empty databases and applies only pending migrations to databases
already tracked by Drizzle.

## TimescaleDB battle tables

`20261005000630_battlelog_timescale` gives Battlelog its TimescaleDB schema in
one step:

- **Battle IDs are UUIDv7.** The first 48 bits of an ID are the battle's
  `createdAt` in Unix milliseconds; `battles_id_createdAt_check` keeps both
  equal, so the list, date filters and analytics order and filter by `id`.
  `createdAt` and `updatedAt` are `timestamptz`.
- **Hypertables.** `battles` and `battle_timelines` are partitioned by battle
  ID in 7-day chunks. `battles` is compressed 7 days after a chunk closes,
  segmented by `"userId"`; timelines are zstd-compressed already and are not.
  TimescaleDB 2.24's compression policy cannot compare a UUID partition with
  `compress_after`, so `20261008210303_battlelog_compress_by_chunk_age`
  compresses chunks 14 days after their creation instead.
- **Participants stay a plain table.** Analytics look up a battle's
  participants one battle at a time. On compressed chunks each lookup
  decompresses a whole batch and plans every chunk: on the local production
  copy, a head-to-head read for one large history ran for more than 8 minutes.
  Compressing participants needs analytics that read a user's participants in
  one pass first.
- **No duplicated or derived data.** Participant statistics live only in their
  columns; `battles.statistics` is computed when a battle is read. A
  participant is identified by `("battleId", "originalId")`.
- **Participant filters are keyed by owner.** `battle_warrior_filters` is the
  one exception to the rule above: it repeats a participant's `name`, `lvl`,
  `ph` and `team` under the battle's `"userId"`. Filtering a history through
  `battle_warriors` takes one scattered lookup per battle: on the local
  production copy the warrior search read 225,000 pages over about 8 seconds
  for an owner of 38,000 battles, past the 2-second read budget. In
  `battle_warrior_filters` an owner's participants are adjacent, and the
  primary key holds every column, so the battle list filters, the analytics
  filters and the warrior search read only the index. Analytics also pick a
  battle's own and opposing participant there and read `battle_warriors` only
  for the rows they return. Rows are written with
  the battle, removed by `BattleDeletion` and never updated.
  `20261116135340_battle_warrior_filters` fills the table from the existing
  participants in one statement (about 6 minutes and 8 GB for 38 million
  participants on the local production copy). Apply it before the release
  that reads the table. The previous release saves battles without filter
  rows until it is replaced, so add them once after the deploy, with a start
  shortly before the migration ran:

  ```sql
  INSERT INTO battle_warrior_filters ("userId", "battleId", "originalId", name, lvl, ph, team)
  SELECT b."userId", w."battleId", w."originalId", w.name, w.lvl, w.ph, w.team
  FROM battles b
  INNER JOIN battle_warriors w ON w."battleId" = b.id
  WHERE b."createdAt" >= '2026-11-16'
  ON CONFLICT DO NOTHING;
  ```

- **Plain side tables.** A unique index on a hypertable must contain the
  partition column, so `(userId, submissionId)` lives in `battle_submissions`.
  `BattleDeletion` removes a battle's rows from every table together instead
  of relying on cascading foreign keys into the hypertable.
- **Timelines.** New battles store the submitted events in `battle_timelines`
  in the same transaction as the battle. Battles saved before kept their events
  in R2, which is gone; their rows and statistics remain, but their timeline
  and raw views answer 404. Only UUIDv7 links resolve. Stop old Battlelog instances before
  migrating. Export `battle_legacy_ids` before deployment if rollback is needed.
  The migration drops only the mapping table. Restore that export before
  restarting an older server.
- **No JIT.** Plans over the hypertables cost more than `jit_above_cost`, and
  compiling them adds about 85 ms to every analytics read.
  `20261008203752_battlelog_disable_jit` sets `jit = off` on the database, so
  it also reaches sessions opened through PgBouncer, which rejects a `jit`
  startup parameter. Sessions opened before the migration keep JIT until they
  reconnect.

The migration creates the tables on an empty database (tests, new
environments) and refuses to run when `battles` holds rows. PGlite has no
TimescaleDB, so tests there keep plain tables.

### Backup and restore

CNPG's barman backups are physical and restore TimescaleDB unchanged. For a
logical copy, dump with `pg_dump -Fd` and restore into a database that already
has the extension:

```sql
CREATE EXTENSION IF NOT EXISTS timescaledb;
SELECT timescaledb_pre_restore();
-- pg_restore -Fd -d battlelog <dump>
SELECT timescaledb_post_restore();
```

Restore with the same TimescaleDB version as the dump.

## Object cleanup

`20260904192453_pending_object_deletions` added `battle_object_deletions`, a
durable outbox from which a worker removed deleted legacy battles from R2.
`20261123162348_drop_battle_object_deletions` drops it together with the R2
storage. Until the rollout replaces them, older Battlelog versions log a failed
cleanup retry every five seconds and cannot delete a legacy battle, whose
deletion records an outbox row; everything else keeps working. Pending rows are
discarded with the bucket.

## User-scoped battle submissions

`20260909045921_scoped_battle_submissions` replaces the global submission ID
index with uniqueness on `(userId, submissionId)`. Existing rows are preserved;
different users may subsequently use the same submission ID. Reusing an ID with
a different battle payload for the same user returns HTTP 400. Equivalent
retries retain the original battle ID, and R2 uploads use `If-None-Match: *` so
an already accepted object is never replaced. A failed initial upload can still
be retried without inserting another battle. Legacy submissions without a
stored semantic fingerprint return their original ID without changing metadata
or replacing raw data; unverified retry content cannot repair those old objects.

Deploy this change as a coordinated write cutover: stop and drain the old
Battlelog writers, apply the migration, then start the updated service. Do not
run old and new writers together: old code performs global submission lookups,
and new code requires the composite index for its conflict target. Keep game
clients retrying failed submissions during the cutover. Do not restore the old
runtime or global unique index after different users have reused a submission
ID; use a forward fix or a compatible release. No existing battle records should
be deleted to make a rollback succeed.

## Combat profile

Apply `20261221044950_cover_combat_profile` during the write cutover.
The ordinary index build blocks writes to `battle_warriors` until commit.
Allow space for the index (2,149 MiB on the local history of about 38 million
warriors), temporary sort files and WAL. The index adds work on warrior inserts
and lets the panel aggregate combat counters and group opponents by profession without reading spell maps.
No battle data needs a backfill.
