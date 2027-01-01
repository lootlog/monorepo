# API database migration evidence

The API schema is maintained in the per-domain
`src/database/drizzle/*.schema.ts` modules. New databases
use `migrations/20260901121000_legacy_prisma_baseline/migration.sql` followed by
subsequent Drizzle migrations. Preserve deployed migration names and SQL hashes.
The baseline includes database constraints originally introduced by handwritten
migrations, including reservation checks.

Run `bun run db:migrate:deploy` to apply pending migrations. Drizzle records
completed migrations in `drizzle.__drizzle_migrations`; existing databases must
retain this journal. The legacy ORM adoption path has been retired. Historical
adoption markers may remain in existing databases but are no longer read or
written. An existing database without a Drizzle journal must be restored with
its migration history before using this runner.

## Guild identifiers

Apply `20270101225146_guild_identifiers` during the coordinated maintenance
window. Stop API writers, readers and workers before migrating. Take a
recoverable database backup and record row counts for loot records,
submissions and pending publications. The migration takes exclusive table
locks to rename objects in place, including the serial sequences. It keeps
loot IDs, submission references, publication IDs and destination arrays.
The JSON updates move the Guild rank in stored user summaries, the Guild
count in group standings and the name in reservation reminders. Allow time
for those updates when estimating downtime.

Before reopening traffic, compare counts against the backup and check
a saved share link, a Guild announcement and the pending outbox destinations.
Start only the matching services. For rollback before reopening traffic,
restore the pre-migration backup and matching service versions together.
After new writes, preserve those records and use a forward repair.

Earlier migration notes and pre-deploy SQL below use the object names at
the time of each migration. On the current schema the loot table and its
index names start with `GuildLootRecord`.

## Test databases

`test/database-fixtures.ts` runs the complete migration history in a private
PGlite instance on its first use in each test process. It stores an uncompressed
data-directory image in memory and closes that instance. Each
`createDatabaseBoundary()` call restores its own database from this image, with
`pg_trgm` and custom enum-array decoding enabled.

Tests can commit transactions, change constraints and close their database
without affecting another boundary. The image is never persisted or generated
ahead of the test run: a broken migration still fails fixture initialization.
Concurrent callers share image preparation, not a live database.

From `apps/api`, run `bun run test` for the API suite, including the fixture's
data, schema and concurrent-boundary isolation checks. The 30-second test timeout
remains until CI measurements establish a safe lower budget for the first cold
initialization under runner contention; faster restores alone do not establish
that budget.

## Durable loot publications

Apply `20260904193330_loot_publication_outbox` before deploying the API that
uses it. Loot acceptance commits the loot, Guild records, submissions,
and publication intents in one transaction. The API process dispatches pending
intents in bounded batches; broker or cache failures retain them for retry after
restart. Request-only test layers do not start this worker.

Delivery is at least once: a process can stop after broker confirmation but
before deleting the intent. The stable `loot-publication:<id>` message identifier
and existing source identifiers must be preserved on replay. Search writes are
upserts; instant notification jobs deduplicate by source event, rule, and target.
Pending notification jobs can be re-enqueued, while terminal jobs stay terminal.

Inspect pending work without exposing event bodies:

```sql
SELECT "id", "lootId", "guildIds", "createdAt", "lastAttemptAt"
FROM "LootPublicationOutbox"
ORDER BY "createdAt";
```

After repairing the failed dependency, leave pending rows in place; the worker
retries them automatically. An archived/deleted Guild loot record no
longer receives pending metadata. Do not delete the table during rollback:
older API versions do not drain it, so retain a compatible dispatcher until its
backlog is empty. The migration cannot reconstruct publications lost before it
was installed; those require reconciliation from their owning data domains.

## Durable Discord channel deletions

Apply `20261118114953_discord_guild_channel_deleted_outbox` before deploying the
API that uses it. A full channel synchronization (manual refresh, stale read or
the bot's `discord.guild.channels.synced` fact) deletes removed channel
snapshots and stores their `discord.guild.channel.deleted` facts in one
transaction. The API process publishes them through the shared outbox
dispatcher with the stable `discord-guild-channel-deleted:<id>` message id;
broker failures retain the rows for retry. Consumers remove the snapshot and the
notification target idempotently, so a replay after an unconfirmed delete is
harmless. Rows cascade with their Guild.

Single-channel deletions reported by the bot are not stored here: the
notifications consumer already receives the bot's own fact.

```sql
SELECT "id", "guildId", "channelId", "createdAt", "lastAttemptAt"
FROM "DiscordGuildChannelDeletedOutbox"
ORDER BY "createdAt";
```

## Recent Guild activity feed

The API owns `GuildKillActivity`, a 24-hour journal of accepted Guild
kills and their publication state. `makeKillCreation` writes a row for `ELITE2`,
`HERO`, `COLOSSUS`, or `TITAN` after the existing Guild Redis deduplication
succeeds. The journal row and the hourly Guild bucket commit in one
database transaction. The row contains the
Guild, world, NPC identifier, display and visibility fields, and server
time. It does not identify a first reporter or copy personal kill history.

`GET /users/@me/feed` returns the latest 20 entries across the caller's accessible
Guilds within the last 24 hours. It reads current membership and roles,
requires loot read access, and applies existing NPC visibility rules before
aggregation or limiting. Kills use the existing administrative bypass; loots use
the existing owner bypass and require visibility of every associated NPC. A
kill entry groups one Guild, world, NPC, and fixed UTC minute, with a
count and stable identifier. Each nonarchived `GuildLootRecord` remains
a separate loot entry, even when another Guild captured the same loot.
Ties use the same stable identifier ordering in both source queries and the
final combined limit.

The response includes `generatedAt`, `windowStart`, and discriminated `kill` or
`loot` items. Each item has its time, world, Guild summary, and NPC
summary. Loot previews include at most three items and `additionalItemsCount`.
The endpoint has no personal reporter identity and does not reconstruct old
kills. See `src/contracts/users/feed-schemas.ts` for the HTTP contract.

`makeGuildKillActivityPublisher` makes one best-effort publication after the
kill transaction commits. The detached attempt has a two-second timeout; failure
is logged and neither rolls back the kill nor retries publication. The history
has no publication state or pending dispatcher. The existing loot outbox remains
unchanged apart from including the complete feed entry in its event.

HTTP and `feed.entry` share the same item contract. Kill entries carry an absolute
count and monotonic version; loot entries have stable identifiers. The gateway
checks current Guild and NPC access before delivery. New feed and kill
events are sent only to web clients offering the `lootlog.feed.v1` capability
alongside the existing realtime subprotocol; older clients retain their existing
event set. Web fetches HTTP
history on entry, after session rejoin, resume, and access changes, then merges complete
WebSocket entries without event-triggered HTTP requests. Live events received
during a history request are buffered and merged by version.

The hourly cleanup runs at minute 15 and deletes expired rows in batches of
5,000, up to 100 batches per run. Queries exclude entries older than 24 hours
before physical cleanup. Hourly cleanup can leave roughly one additional hour
of expired rows on disk; downtime can leave a larger backlog. The hourly kill
buckets and lifetime baselines remain intact. This retention policy does not change
existing aggregate or loot retention. Lost live publications remain available
through the next HTTP history request until they expire.

Apply `20260906011645_guild_kill_activity` to create the history table directly
without publication columns or a pending index. Deploy the compatible gateway
before enabling the new API publisher, then deploy Web. The migration does not
backfill old activity. Keep the history table when rolling back the feature;
earlier released APIs can ignore it. Review the migration journal against
migration files before applying changes; never rewrite earlier hashes to bypass
a mismatch.

The isolated PostgreSQL integration fixture contains 270,000 accepted rows,
90,000 in the queried Guild, with half of those NPCs hidden from the
reader. One `EXPLAIN (ANALYZE, BUFFERS)` run measured 59.447 ms for the feed SQL;
`pg_total_relation_size` measured 105,078,784 bytes for the journal and its
indexes. These are local fixture measurements, not production latency or a
capacity guarantee. The ratio is about 389 bytes per row for this fixture;
retained volume, NPC text lengths, index maintenance, and concurrent requests
can change both cost and storage.

Run the feed integration tests only with their disposable database preload:

```sh
cd apps/api
bun --conditions=development test --preload ./test/bun.e2e.setup.ts ./test/user-feed.integration.test.ts
```

The test refuses to construct its database client unless that preload has
registered the exact disposable PostgreSQL connection in the current process.
It covers current access and revocation, NPC filtering before grouping, archived
loots, bounded previews, grouping and tie order, duplicate submissions,
transaction rollback, best-effort publication failure, shared HTTP/live entries,
retention, and the populated query.

## Vanity URLs that look like Guild ids

`20260919162954_guild_vanity_url_not_id_like` clears every stored vanity URL
whose slug is empty, all digits, or the reserved `battles` route, then adds
`Guild_vanityUrl_not_id_like_check`. Affected Guilds stay reachable by
id and can choose a new vanity URL. Count them first:

```sql
SELECT count(*) FROM "Guild"
WHERE "vanityUrl" IS NOT NULL
  AND trim(BOTH '-' FROM regexp_replace(lower("vanityUrl"), '[^a-z0-9]+', '-', 'g'))
      ~ '^([0-9]*|battles)$';
```

Apply the migration before deploying the API revision that validates vanity
URLs. Only that revision writes `guild-lookup:v2:*` cache entries, so applying
the migration first guarantees no entry can hold a vanity URL the migration
cleared; in the reverse order such an entry would outlive the migration by up
to one hour, keep a cleared `battles` alias resolving, and make the settings
form resubmit the stale value into a 400. The constraint also closes the write
path at once: until the new revision ships, the older one answers an all-digit
or empty-slug vanity URL with a 500 instead of a 400, and every other save is
unaffected. Legacy `guild:<id or vanity URL>` cache entries are never read
again and expire within one hour.

## Free-text loot search

`20260920141617_player_snapshot_name_trigram` installs `pg_trgm` and adds
`PlayerSnapshot_name_trgm_idx`. `pg_trgm` is a trusted extension, so the
database owner can install it without superuser rights. Apply the migration
before deploying the API revision that resolves search terms; an older revision
ignores the index.

`makeLootQueryPersistence` resolves the `search` term before the page query. It
asks, concurrently, which `ItemSnapshot`, `NpcSnapshot` and `PlayerSnapshot`
ids match it. Each relation then contributes an arm only when it can still
match, using the resolved snapshot ids instead of a correlated name join. A
term that matches no snapshot skips the page query and returns no rows.

The previous condition ORed four correlated subqueries that read a snapshot row
and ran `ILIKE` for every loot the descending scan examined, so a term matching
nothing paid for the whole Guild before returning nothing. Measured on a
local production copy (13,403,753 loots; the largest Guild holds 383,683
nonarchived records; `shared_buffers` 512 MiB, parallel query disabled), a
no-match term exceeded a 60 s statement timeout; after the change the same
request resolves in about 11 ms of database time and runs no page query. These
are local fixture measurements, not production latency.

`Loot.location` is no longer searchable. The fourth arm matched map names,
which the product never offered: the Web search field advertises items,
monsters and players, and the loot query contract has no location filter.
Removing it also removed the only reason to index a text column on the
13-million-row `Loot` table.

A term matching more than `LOOT_SEARCH_SNAPSHOT_LIMIT` snapshots of one
relation keeps that relation's original pattern arm: such a term matches
densely, so the descending scan reaches its page early. Case-insensitive
substring semantics over item, NPC and player names, Guild isolation,
archival, visibility, ordering and filter combinations are unchanged; the
resolution queries use the same `ILIKE` patterns the arms used before.

`search` is the fallback for names the search service has not indexed. The Web
palette resolves what the user types through `apps/search` and commits exact
names into `npcs`, `itemNames` or `players`; when that service is stale, broken
or missing an entry, the palette offers the typed term as a direct loot search
instead. It reads the same snapshot rows the loot list already owns, so a
missing search index cannot hide a loot from its Guild.

`PlayerSnapshot_name_trgm_idx` measures 36 MB on that copy and replaces a
250 ms sequential scan with a sub-millisecond probe. Loot ingestion adds one
GIN entry per inserted player snapshot; the copy received at most about 30,000
loots per day during the sampled week. The migrator runs inside a transaction,
so this is a plain `CREATE INDEX` holding a `SHARE` lock on `PlayerSnapshot`
while it builds.

## Guild lookup indexes

`20260928183954_organization_lookup_indexes` adds `Role_guildId_idx` and
`LootlogConfigNpc_lootlogConfigId_idx` for Guild role lists, NPC
configuration reads, loot acceptance, and Guild deletion. It removes
the redundant nonunique `Role_id_guildId_idx`, retaining `Role_id_guildId_key`
and all existing constraints. Query results and HTTP contracts are unchanged.

Run `bun run db:migrate:deploy` from `apps/api` during a low-traffic window.
The runner executes pending migrations in a transaction, so it cannot use
`CREATE INDEX CONCURRENTLY`. Each index build temporarily blocks writes to
its table. Dropping the redundant index also blocks reads of `Role`; the drop
runs last to avoid holding that stronger lock during the builds. Locks remain
until the migration transaction commits. Older API revisions can use the new
indexes, so an application rollback does not require reverting this migration.

Before migration and again after a comparable period of normal traffic, collect
the following counters from the API database in separate, fresh transactions:

```sql
SELECT relname, seq_scan, seq_tup_read, idx_scan, n_live_tup
FROM pg_stat_user_tables
WHERE schemaname = 'public'
  AND relname IN ('Role', 'LootlogConfigNpc')
ORDER BY relname;

SELECT relname, indexrelname, idx_scan, idx_tup_read
FROM pg_stat_user_indexes
WHERE schemaname = 'public'
  AND relname IN ('Role', 'LootlogConfigNpc')
ORDER BY relname, indexrelname;
```

Compare counter deltas without resetting shared statistics. Selective lookups
by `guildId` or `lootlogConfigId` should use the new indexes and stop repeatedly
reading whole tables. Confirm with `EXPLAIN (ANALYZE, BUFFERS)` for the affected
role and NPC configuration reads using representative Guild ids. A
sequential scan remains valid for broad queries or very small tables, so a
nonzero `seq_scan` delta alone does not establish a regression.

Local verification used disposable PostgreSQL 17.10 with 770 synthetic
Guilds, 15,400 roles, and 6,900 NPC configuration rows. Drizzle-generated
queries returned identical ordered rows before and after migration. All three
plans changed from sequential scans to scans of the new indexes. The following
execution times are medians of five warm `EXPLAIN (ANALYZE, BUFFERS)` runs,
not production latency estimates:

| Lookup                                            | Rows returned | Before / after, ms | Before / after shared buffer hits |
| ------------------------------------------------- | ------------- | ------------------ | --------------------------------- |
| Roles in one Guild, ordered by position           | 20            | 0.537 / 0.014      | 266 / 4                           |
| NPC configuration for one Guild, ordered by id    | 9             | 0.202 / 0.013      | 92 / 3                            |
| NPC configuration for three Guilds, ordered by id | 27            | 0.385 / 0.021      | 92 / 9                            |

The installed migrator applied the new migration to the populated database,
recorded its exact SQL hash, and made no changes on a second run. Existing
uniqueness and foreign-key checks still rejected duplicate roles, missing
parents, and restricted parent deletions.

## Discord member synchronization

`20260928224047_member_sync_hot_updates` removes
`Member_userId_guildId_active_lastDiscordSyncAt_idx`. The stale-member query in
`user-guild-list.data-layer.ts` already restricts one Discord user to known
Guild ids. `Member_userId_guildId_key` bounds that query to at most one
row per Guild; `active` and `lastDiscordSyncAt` remain filters on those
rows. No current query needs a timestamp-leading index.

A successful Discord read still advances `lastDiscordSyncAt` and attempt
metadata, even when the member and roles match. This records freshness without
rewriting unchanged profile fields or role assignments. Removing the timestamp
index makes these updates eligible for PostgreSQL HOT updates when the existing
heap page has enough free space. Real changes to indexed `active` or
`globalUserId` still need index maintenance. The migration does not change
`fillfactor` or autovacuum settings. See PostgreSQL's
[HOT requirements](https://www.postgresql.org/docs/17/storage-hot.html).

The soft refresh TTL stays at 15 minutes outside the local environment. It is a
refresh trigger, not a hard authorization expiry. Raising it to an hour would
extend the interval before discovering revoked access. The current bot does
not consume member-update or member-removal events, so push delivery cannot
replace this refresh. Role changes and reactivation still invalidate member
caches and publish `members.update`; deactivation publishes `members.remove`.
Name and avatar changes invalidate member views without triggering a permission
rebalance. Successful no-op synchronization refreshes permission-cache freshness
without publishing a change event.

`MemberSyncDelivery` stores one pending delivery per member in the same
transaction as the member and role changes. Every writer that deactivates a
member queues it the same way: Discord synchronization, Guilds missing
from the user's Discord guild list, manual deactivation and guild deletion.
`permissionsChanged` remains true if any pending change requires permission
invalidation, and each queued change increments `version`.

Delivery first claims the row by setting `claimedUntil` 30 seconds ahead in one
autocommitted statement. It then reads the committed member state and performs
the Redis invalidation and RabbitMQ publication outside any database
transaction, with a 10-second timeout. A successful delivery deletes the row
only if `version` is unchanged; a change queued meanwhile keeps the row and is
delivered next. A failed delivery releases its claim, and a claim left by a
stopped process expires. A process failure after publication but before
deletion can publish the event again; consumers must continue to accept
at-least-once delivery.

The `BullWorkers` background layer runs
`makeMemberDelivery.dispatchPending` immediately on startup and waits five
seconds between passes. Each pass handles at most 25 unclaimed pending members
through the same delivery used after each write. A cursor advances by
`memberId` and cycles through the backlog so repeatedly failing rows cannot
block later rows. Recovery does not require a new Discord sync, a redelivered
guild event or another request from the affected member.

Apply the migration before deploying the API revision that uses
`MemberSyncDelivery`. The transactional migrator uses ordinary `DROP INDEX`,
which briefly blocks reads and writes to `Member`; choose a low-traffic window.
The migration sets a five-second `lock_timeout`, so a busy `Member` table fails
the whole migration instead of queuing application traffic behind it; retry it
when traffic allows. The index drop runs last so its lock is not held while the
new table and foreign key are created. An application rollback
does not need to recreate the removed index. Older API revisions do not drain
pending deliveries, so retain the table and a compatible dispatcher until the
backlog is empty. Finish in-flight old-version syncs and retry their failed jobs
before switching the member workers. Older writers do not create pending rows,
so the migration cannot reconstruct an invalidation lost before that writer
was deployed; any such failure needs reconciliation through the old writer.

### Measure the change

Before rollout and after comparable normal-traffic intervals, collect these
counters in fresh transactions. Compare deltas without resetting shared
statistics:

```sql
SELECT relname, n_tup_ins, n_tup_upd, n_tup_del, n_tup_hot_upd,
       n_live_tup, n_dead_tup, last_autovacuum,
       pg_table_size(relid) AS table_bytes,
       pg_indexes_size(relid) AS index_bytes
FROM pg_stat_user_tables
WHERE schemaname = 'public'
  AND relname IN ('Member', '_MemberToRole')
ORDER BY relname;

SELECT count(*) AS pending_deliveries, min("createdAt") AS oldest_pending
FROM "MemberSyncDelivery";
```

Role-assignment inserts and deletes should follow actual role changes.
`Member` updates still include freshness writes; compare the HOT update ratio
and table growth as well as their count. Compare `members.update`, gateway
`permissions.rebalance`, and permission endpoint rates with observed role and
active status changes. Pending deliveries should drain automatically after a
failed cache/broker dependency recovers. Do not delete pending rows to make the
backlog metric disappear.

Local verification used disposable PostgreSQL 17.10 with 100,000 synthetic
members. The Drizzle-generated stale-member query returned the same 13 rows
before and after migration, switching to `Member_userId_guildId_key`. Median
execution time over five warm runs was 0.026 ms before and 0.019 ms after, with
four shared buffer hits in each plan. In a fixture with `fillfactor=70` to
isolate HOT eligibility, 1,000 spaced metadata updates changed from zero HOT
updates before migration to 1,000 after it. These are fixture measurements,
not production latency or HOT-rate guarantees. The installed migrator applied
the migration, recorded its SQL hash, and made no changes on a second run;
deleting a member also deleted its pending delivery through the foreign key.

### Reclaim existing bloat

The migration prevents unnecessary future work; it does not compact the
existing `Member` or `_MemberToRole` heaps. Reclamation is a separate database
operation after the corrected sync behavior is deployed and measured.

1. Record table/index sizes, live/dead row estimates, autovacuum progress and
   long-running transactions. Confirm recoverable backups and available disk
   space, then rehearse the chosen operation on a restored database. Dead-row
   estimates alone are not a measurement of reusable space or heap bloat.
2. Let autovacuum reclaim reusable space, or schedule ordinary
   `VACUUM (ANALYZE)` for these two tables. It normally keeps freed space inside
   the table rather than returning it to the filesystem. See PostgreSQL's
   [vacuum guidance](https://www.postgresql.org/docs/17/routine-vacuuming.html).
3. If filesystem reclamation is required, use the established logical migration
   and cutover procedure, or schedule a table repack. Both tables have primary
   keys. For `pg_repack`, verify server/extension/client compatibility and
   privileges, reserve the documented extra disk capacity, avoid concurrent
   DDL, and start with `--dry-run`. Target only `public."Member"` and
   `public."_MemberToRole"`; use `--no-kill-backend` so a lock conflict skips a
   table instead of cancelling application sessions. Repack still takes short
   exclusive locks at setup and swap. See the
   [pg_repack requirements and options](https://reorg.github.io/pg_repack/).
4. If repack or a logical cutover is unavailable, plan a maintenance window for
   `VACUUM FULL`; it rewrites the table, needs extra disk space and holds an
   exclusive lock. It is not part of the application migration.
5. Recheck sizes, constraints, query plans, pending deliveries and permission
   revocation after reclamation. Leave autovacuum enabled and continue comparing
   counter deltas to detect renewed churn.

## Immutable NPC observations

`NpcSnapshot` records the attributes accepted with a loot submission. Lists,
details, statistics, feed entries, allocation, and derived delivery use that
observation for NPC display and source visibility. A later observation does not
change the level used to authorize an earlier loot. For example, observations
of the same NPC id and name at levels 183 and 210 use separate revisions: a
role capped at 190 can satisfy the level condition for the first, but not the
second. Other Guild access checks still apply.

Allocation mutations require current loot write access and visibility of the
persisted source loot. Queued and retried loot notifications recheck that source
before dispatch; ordinary user notification history also uses current source
visibility. Revoking access can therefore block pending delivery and hide a
history entry without changing the accepted loot or its NPC observation.

`createNpcSnapshotHash` in `packages/database/src/snapshot-hash.ts` identifies a
revision by its identity namespace, game version, supplied NPC id, name, derived
NPC type, level, icon, profession, weight and Margonem type. Every world of an
edition uses the same NPC ids, so the world is not part of it (see
"Revisions per game edition" below). The icon is stored relative to Margonem's
NPC image directory (`normalizeNpcIcon` in `@lootlog/domain/npc-icon`), so a
rendered CDN URL and the relative path of one graphic are one revision; game
client adapters apply the same function. Missing and null optional attributes are
equivalent; empty strings and zero remain distinct values. The name participates in revision identity, so a rename creates a new
revision. Returning to an identical observation reuses its existing revision.
This model has no mutable latest-NPC record for a delayed submission to regress.
Retrying an already accepted loot keeps its original snapshot associations.

`identityNamespace` records what `npcId` means; its values are defined in
`@lootlog/schema/npc-identity`. Margonem gives every spawn a runtime id
(`npc.id`, the battle `originalId`) and every monster template a template id
(`npc.tpl`). Clients that send `npcs[].templateId` store the observation under
`template` with that id. A client that reports `runtimeId` without a template
stores it under `runtime`; the API never promotes a runtime id to a template.
Deployed clients that send only the overloaded `id` keep `legacy`: normal battle
loot may have supplied a template id, while fallback and dialog loot may have
supplied a runtime id. Equal numbers in different namespaces are unrelated, and
no mapping between them is inferred. The game version, described below,
separates Margonem editions.

`20260930102644_loot_npc_runtime_id` adds the nullable `LootNpc.runtimeNpcId`,
the looted spawn reported beside the catalog identity. Adding a nullable column
without a default changes only the catalog. Older rows and older clients leave
it null. The activity feed uses it, falling back to the snapshot id, to link a
loot to the kill of the same spawn, because kills and NPC statistics are keyed
by the runtime id.

Timers keep `npcId` and `timerKey` on the runtime id, so spawns of one template
keep independent timers; manual timers keep their generated id with a null
template. The timer `npc` JSON stores `templateId`. An automatic submission
without one keeps the stored value, and event respawn windows preserve it.
`TIMER_BEFORE_SPAWN` rules match `npcTemplateIds` against it and `npcId` or
`npcIds` against the timer's own id.

Deploy explicit identities in this order: apply the migration, deploy search
(which accepts `identityNamespace`, keeps legacy catalog keys, and prefixes the
others), then the API, then Web, then the game client. An API rollback keeps
accepting new clients because they still send `id`. Keep search at least at
this revision while the API publishes namespaced observations, or equal ids
from different namespaces would share one catalog group. Saved filters and
legacy snapshots are not remapped; that repair belongs to
[LOO-38](https://linear.app/lootlog/issue/LOO-38).

`20260930003916_npc_observation_revisions` adds `identityNamespace` with default
`legacy`, nullable `world` and `snapshotHash`, and replaces `NpcSnapshot_npcId_name_key` with
`NpcSnapshot_npcId_snapshotHash_key`. Existing rows retain their attributes and
`LootNpc` associations; their world and hash stay null because the migration
cannot recover the original observation or identity provenance. New submissions
use hashed revisions, including when their attributes match an unhashed legacy
row. The API acceptance writer and CLI seed writer share the revision function.
The existing name and type/level indexes remain available to readers.

NPC search publications carry the optional `snapshotHash`; since LOO-250 the
search consumer ignores it and stores one document per catalog entry (see
"Revisions per game edition"). It preserves an accepted NPC type;
classification from weight remains a fallback for legacy type values.

Public NPC search remains a catalog of suggestions with the existing NPC ids.
Each indexed document is one catalog entry, keyed by its game version,
identity namespace, id and Margonem type; legacy keys omit the namespace. A
large revision history for one NPC therefore cannot consume the hit limit for
other catalog identities, including requests that resolve several selected NPC
ids. Until the LOO-250 index rebuild, older documents were grouped with
Meilisearch's `distinct` on an internal `catalogKey`; LOO-252 removed both. The
existing name/type collapse still applies and keeps a template
hit over legacy and runtime hits of the same name and type. Search ranking chooses
the displayed suggestion; it is not a current-level authority or a source of
loot access decisions. Neither hash order nor the highest observed level
establishes chronology. The notification rule form stores a selected template
hit as a template id; timer-based selection and source visibility remain the
work of [LOO-37](https://linear.app/lootlog/issue/LOO-37).

Deploy this change with a coordinated writer transition:

1. Stop routing new loot writes to the old API revision and let in-flight
   requests finish. Stop old seed/import jobs that write `NpcSnapshot`, then
   stop old search instances so their consumers cannot write documents without
   catalog grouping metadata during the transition. Retain queued publications.
2. Apply the migration with `bun run db:migrate:deploy`. The migrator runs in a
   transaction; schedule the unique-index replacement for a window that allows
   the required table locks.
3. Deploy the new search service before the new API publisher. Its startup
   settings make `catalogKey` and `id` filterable, and it accepts both hashed and
   older events. After the database migration, rebuild the indexes with
   `bun run seed` in `apps/search`; the rebuilt documents include the grouping
   field.
4. Start only API and seed/import revisions that target the new snapshot key,
   then resume ingestion. Old writers use `ON CONFLICT (npcId, name)` and cannot
   run after the old unique index is removed.
5. Verify that new loots reference rows with non-null world and hash, and that
   different levels under one id and name coexist without changing earlier
   links. Check a restricted role through the list, detail, and derived views.

The HTTP payload is unchanged, so existing userscripts and browser extensions
continue to submit through the same API. Snapshot hashing adds no game-client
work. During rollback, retain a writer compatible with the new schema and reuse
a compatible immutable image and a hash-aware search consumer. Do not restore
the old unique index once multiple revisions share an id and name. Do not delete
new revisions or relink accepted loots to make an older writer fit.

This migration prevents new snapshot collisions. It does not correct historical
levels, reconstruct lost request data, remap overloaded ids, or repair historical
NPC attributes in search projections and saved notification filters. Those
changes require independent evidence and the auditable repair tracked in
[LOO-38](https://linear.app/lootlog/issue/LOO-38).

### Margonem source evidence

The inspected external source snapshot is identified by bundle filename
`main.min1781609507010.js`. Paths below are relative to its extracted
`src/js/Margonem` directory; the filename does not establish a verified build
date, origin, or coverage of every deployed NI/SI version.

- `core/characters/NpcManager.js:166-192` indexes instances by `npcData.id`;
  lines 231-246 clone template data by `data.tpl` and skip the template's `id`.
  `core/Communication.js:602` contains an example with runtime id `313103` and
  template id `257636`.
- `core/characters/NpcTplManager.js:13-26` replaces template contents under an
  existing id. `core/Updateable.js:3-13` applies supplied fields to an instance,
  and `core/characters/NpcManager.js:252-261` resolves its current icon.

These implementations support retaining observed content separately from
identity. They do not establish historical runtime/template mappings. Lootlog's
bridge already keeps runtime `id` and `templateId` separately in
`apps/game-client/src/lib/margonem-runtime/runtime-adapter.ts`; this snapshot
migration leaves that boundary and the existing client transport unchanged.

## Margonem game version

`GameVersion` from `@lootlog/schema/game-version` names the Margonem edition
that produced an observation: `pl` for `*.margonem.pl`, `en` for
`*.margonem.com`. `world` scopes gameplay and stays independent of it. The
edition namespaces catalog identities; it does not prove the language of every
text in a payload.

The game client derives it once per page in the runtime adapter
(`resolveGameVersion`) from the page hostname: the edition domain itself or
any subdomain of it; the client needs no world list. Lookalike and unknown
hosts resolve to null and are never treated as Polish. NI and SI are served
from the same world URL and differ only by the `interface` cookie, so the
hostname gives both interfaces, and every installation method, the same value. The character list uses the same value to pick the edition's public
API; on an unrecognized host it reads only the game's own cached list.

Evidence from the source snapshot described below: `core/Communication.js:376-395`
builds the WebSocket URL as `<world>.margonem.<page TLD>`, `core/HelpersTS.ts:92-101`
reads the edition from `__build.lang` and compares it with `CFG.LANG` (`pl`,
`en`), and `checkOldBrowser.js:27-30` switches a `pl` player to SI by setting
the `interface` cookie for the `margonem.pl` domain rather than changing the
URL. The snapshot does not establish that no other edition domain exists; an
unlisted domain stays unknown until verified.

`POST /loots` requires `gameVersion`. The API validates the value but cannot
verify it: requests reach it through the browser extension or userscript
transport, not from the game page's origin. It is provenance, not a
Guild authorization input. The game client does not submit a loot from
a host whose edition it cannot recognize.

`20260930143511_loot_game_version` creates the `GameVersion` enum and adds the
nullable `Loot.gameVersion` and `NpcSnapshot.gameVersion`. Adding nullable
columns without a default changes only the catalog. Existing rows stayed null
until the repair described in "Legacy association repair" below filled them;
`20261001102051_loo_250_cleanup` then made the columns `NOT NULL`.

- The loot `uniqueId` still hashes item hids and world, so a retry, or the same
  loot submitted by an older and a newer client, resolves to one loot. The first
  accepted game version is kept; a later submission never changes it.
- NPC revisions of different editions never share a row.
- NPC search publications carry `gameVersion`. Search adds it to the document,
  prefixes the catalog key with it, and returns it on NPC hits. Name
  suggestions stay separate per edition.
- Item revisions and item search documents include the game version; see
  "Item observation revisions" below.
- Timers remain keyed by Guild, world and runtime NPC id and do not
  store a game version. The timer model assumes that members of a Guild
  play the same edition on a given world.

Deploy the migration, then search, then the API, then the game client. An API
rollback keeps accepting new clients because older revisions ignore the field.

## Item observation revisions

`ItemSnapshot` records one observed revision of an item template: its game
version, item id, name, icon, item type, and revision stats.
`createItemSnapshotHash` in `packages/database/src/snapshot-hash.ts` hashes
these into `snapshotHash`, and `ItemSnapshot_itemId_snapshotHash_key` makes it
the revision identity. A Polish and an English name with equal stats, a rename,
an icon change, or a stat change are separate revisions; an identical
observation reuses its revision. Names are stored as the client sent them and
are never translated.

Margonem item stats also carry per-instance values. `ITEM_INSTANCE_STAT_KEYS`
in `packages/domain/src/item-stat.ts` lists them: `created`, `gold`,
`amount`, and `opis`. `splitItemStat` removes them from the revision, so they
never create one, and the API stores them on the looted item as
`LootItem.instanceStat`. Loot lists, details, the activity feed, and chat
allocation join both parts with `joinItemStat` (or the equivalent SQL in the
feed), so each loot shows its own creation time, amount, gold value, and
description instead of those of the revision's first writer. `statsHash` keeps
the hash of the revision stats alone, unchanged from earlier revisions, so
presentation variants of one stat revision remain groupable.

`20260930150928_item_observation_revisions` drops
`ItemSnapshot_itemId_statsHash_key`, adds nullable `ItemSnapshot.gameVersion`,
`ItemSnapshot.snapshotHash`, and `LootItem.instanceStat`, and creates
`ItemSnapshot_itemId_snapshotHash_key`. Existing rows and `LootItem` links keep
their values. Their `snapshotHash` stays null because the first writer chose
their name and icon and their `statRaw` kept its per-instance values; new
observations never reuse them. Loot items accepted earlier keep a null
`instanceStat` and show the stats stored on their snapshot. Repairing the
existing associations belongs to
[LOO-38](https://linear.app/lootlog/issue/LOO-38), not to a translation update.

On a local copy of production (28,634 item snapshots, 21 MB; about 32 million
loot items, 8.3 GB), the migration completed in well under a second: the index
is rebuilt on the small snapshot table, and adding nullable columns without a
default changes only the catalog of `LootItem`. The rebuilt search seed query
read all 28,634 snapshots in about 8 seconds and produced 13,625 item
documents. These are local measurements, not production latency.

The API acceptance writer and the CLI seed writer share `splitItemStat` and
`createItemSnapshotHash`. Drain earlier API and seed writers before applying
the migration: their `ON CONFLICT ("itemId", "statsHash")` target no longer
exists. Watched items are unaffected: they store the selected item id and
name, match drops by item id and world, and read presentation from a snapshot
with that id and name.

Item search publications carry the revision stats and `gameVersion`. Search
stores one document per game version, item id, and name, and merges worlds
into it, so each language of an item stays searchable instead of the last
observation replacing it. Search revisions before this one ignore the field and
keep one document per item id. Deploy search before the API, then rebuild the
search indexes with `bun run seed` in `apps/search` to replace the documents
keyed by item id alone.

## Revisions per game edition

Margonem uses the same NPC and item ids on every world of an edition
([LOO-250](https://linear.app/lootlog/issue/LOO-250)). Revisions are therefore
one per edition, and every loot and revision records its edition.

- Loot acceptance stores the declared `gameVersion`. The API keeps no map from
  worlds to editions.
- `createNpcSnapshotHash` leaves the world out (`npc-observation-v2`) and
  requires the game version, so one observation on several worlds of an
  edition is one revision and editions never share one. `NpcSnapshot` has no
  world; the loot keeps it. `createItemSnapshotHash` always receives an
  edition.
- Search stores one NPC document per edition, identity namespace, id and
  Margonem type, with a merged `worlds` list, as items already did. NPC
  publications carry the observing `lootId`; a document keeps the attributes
  of the latest loot, so a retried or redelivered older publication only adds
  its world. `/npcs` and `/items` take no `world` parameter; on `/all` it
  still filters players. The index rebuild (`bun run seed`) takes the edition
  of each loot.

## Legacy association repair

Rows written before immutable, per-edition revisions could point at the wrong
revision, and most had no edition: legacy NPC revisions kept the first level
seen for an id and name ([LOO-38](https://linear.app/lootlog/issue/LOO-38)),
legacy item revisions kept the first name seen for an id and stats, revisions
accepted between LOO-34 and LOO-250 were one per world, and loots from clients
without a game version had none. A one-off, resumable command
(`repair:legacy-associations`, removed in
[LOO-252](https://linear.app/lootlog/issue/LOO-252); see the history of
`src/legacy-repair`) planned a manifest from independent evidence, applied it
in bounded batches with a log of every change, and could roll it back.

`20260930204919_legacy_association_repair` and
`20261001000448_legacy_repair_snapshot_log` created its log tables
(`LegacyRepairRun`, `LegacyRepairEntry`, `LegacyRepairLink`,
`LegacyRepairSnapshot`) and `NotificationRuleUnresolvedSelection`.

### Production results

On 2026-10-01, `LOO-250-prod-1` backfilled `Loot.gameVersion` on 13,802,227
loots, promoted 6,503 NPC and 28,745 item revisions to their edition, retired
2,943 item revisions with their 15,169 links into the promoted ones, and
relinked 313,673 links. `LOO-250-prod-2` relinked the 10,188 links of
revisions written by the previous API between the local dry run and the
deploy. The search indexes were then rebuilt with `bun run seed`. Dev ran as
`LOO-250-dev-1`.

Afterwards every loot and linked revision had a game version. The only links
that point at a revision of another edition are 335,814 item links for which
that edition has no revision with the same item id and type
(`noSameEditionName`); a name is never translated. Legacy revisions whose
links were all relinked keep no links. Saved notification selections from the
LOO-38 dry run were never applied.

If a repair is ever planned again: on production, the plan query that grouped
link ids by edition picked a nested loop and ran for many minutes on about five
CPU cores. The second production plan used a one-off patch instead.

### Cleanup

`20261001102051_loo_250_cleanup` ends the rollback option of both runs:

- It drops the repair log tables and `NotificationRuleUnresolvedSelection`,
  together with the `unresolvedSelections` field of notification rules.
- It deletes revisions without an edition that no loot links (213 NPC and 221
  item revisions, counted read-only on production on 2026-10-01, with no
  linked revision without an edition). Only rows the repair relinked
  away remain without one, and no writer can match their hashes again. A
  linked revision without an edition aborts the migration instead.
- It drops `NpcSnapshot.world` and makes `gameVersion` `NOT NULL` on `Loot`,
  `NpcSnapshot` and `ItemSnapshot`.

On the local production copy the migration took about 3.2 seconds, 2.9 of them
for `Loot` `SET NOT NULL`, which scans the table under an exclusive lock that
also blocks loot reads. Run it outside peak hours. These are local
measurements, not production latency.

Deploy search, the API, the Web app and the game client first, then apply the
migration: the API before this change reads the dropped table and column. The
API before this change also accepts loots without a game version; once it is
replaced, they are rejected with `400`. Search now rejects publications without
a game version; every API since LOO-250 sends one, so only publications queued
before that deploy would be lost. Its NPC and item indexes stop declaring
`world` and `catalogKey` filterable, which Meilisearch applies once at startup;
existing documents need no rebuild.

### Unlinked duplicate revisions

`20261001111738_drop_unlinked_duplicate_revisions` deletes the revisions the
repair relinked away: no loot links them, and a linked revision repeats every
attribute they hold. On production on 2026-10-01 (read-only, before the cleanup
above) these were 6,394 NPC revisions, per-world rows that differed from their
edition revision only in `world`, and the 2,943 item revisions retired by
`LOO-250-prod-1`. They were every unlinked revision with an edition. The NPC
rows carry pre-edition hashes and the item rows none, so no writer can select
them during the migration; an unlinked revision without a linked twin is kept.

Readers that query revisions without a link see no change: watched items and
the colossus check find the linked twin's identical values, and name and search
lookups only lose ids that matched no loot. Apply it after the cleanup above.

## Player snapshot merge

Legacy writers hashed the same player snapshot with the full profession
(`MAGE`, the 2025-11-24 migration) and with its shortname (`m`, loot and timer
writers until 2026-09-06), so one character content could be stored twice.
`resolvePlayerSnapshots` looks snapshots up by content and writes `v2:` hashes,
so no new duplicates appear.

`20261001123619_merge_duplicate_player_snapshots` keeps the lowest id of each
content, which `resolvePlayerSnapshots` already selects, moves `LootPlayer`,
`LootMapPlayer`, `Timer` and `TimerHistoryEntry` references to it and deletes
the other rows. It then deletes snapshots that nothing references: timer
actors whose timer moved to another snapshot, was deleted or pruned its
history. These keep appearing, and a later cleanup can repeat its last
statements.

On the local production copy on 2026-10-01 it deleted 2,843 unreferenced and
117,649 duplicate snapshots (900,305 to 779,813) and moved 10,791,774 loot
players, 5,997 timers and 56,173 history references. Every loot, timer and
history reference count stayed the same. It took about 4.6 minutes, mostly the
`LootPlayer` update and the foreign key probes of the delete. Loot reads and
submissions are not blocked. Timer and history references are `ON DELETE SET
NULL`, so a reference written while their snapshot is deleted would be cleared
silently:

- Merged rows are never selected by writers, and timers move to the kept row
  just before the merged rows are deleted. Timer resets on about 6,000 timers
  wait for the last ~25 seconds.
- Unreferenced snapshots are locked first and re-checked in a new statement,
  so a reference committed before the locks keeps its snapshot. This runs last,
  for about 8 seconds. A loot submission or timer change that resolved one of
  them and references it after the locks fails its foreign key check once the
  migration commits.

Run it outside peak hours. These are local measurements, not production
latency.

### Relative NPC icons

`20261001134324_relative_npc_icons` stores every NPC icon in the form of
`normalizeNpcIcon`, which the API applies to new loots, kills and automatic
timers: the old interface reported the rendered CDN URL of an icon Margonem
keeps relative to `/obrazki/npc/`, and some timers carried that prefix twice.
It rewrites `NpcSnapshot`, the kill statistics, `Timer`, `TimerHistoryEntry`
and `EventHeroNpc` rows whose icon is not in that form.

A revision whose normalized icon repeats another revision of the same NPC is
merged into the one more loots link (the lower id on a tie): its `LootNpc` rows
move there and the revision is deleted. The merged revisions differ only in the
icon form, so no loot changes its visible NPC, level or type. Every other
affected revision keeps its id and links, and its `snapshotHash` is recomputed
in SQL with the formula of `createNpcSnapshotHash`; a revision without a hash
keeps none. The migration test checks the SQL hash against the TypeScript
function. Kill statistics, timer, timer history and event hero rows only change
the icon; `updatedAt` stays.

The kill statistics, including the large `*Bucket` tables, have no index on the
icon, so the migration scans them first. Updated rows stay locked until commit,
so a concurrent kill or timer write to one of them waits for the migration; the
`Timer` rows are updated last to keep that wait short.

Neither the API container nor its deployment applies migrations. Deploy the
API revision that normalizes icons on write first; once no older API pod runs,
apply the migration with `bun run db:api:migrate:deploy`. Rows an older API
revision writes after the migration keep a full URL. The migrator applies every
pending migration in one transaction: run together with the player snapshot
merge above, this one adds its time to that run and its row locks come last.
Afterwards these counts should stay at zero:

```sql
SELECT count(*) FROM "NpcSnapshot"
WHERE "icon" ~* '/obrazki/npc/' OR "icon" LIKE '/%';
SELECT count(*) FROM "Timer"
WHERE "npc"->>'icon' ~* '/obrazki/npc/' OR "npc"->>'icon' LIKE '/%';
```

NPC search documents keep the icon they were written with until the next
observation or an index rebuild, and other services (activity, battlelog) keep
their own copies; the web and game client NPC tiles therefore still accept an
absolute icon URL.

## Database audit cleanup

`20261001154027_db_audit_cleanup` removes data and indexes that the October
2026 audit found unused. Production index counters (never reset since the
cluster was created) and a local production copy were the evidence.

- It deletes `Loot` rows without an `OrganizationLootRecord`, with their items,
  players and NPCs, and the item, NPC and player snapshots only they
  referenced. Legacy writers left about 3.2 million such loots between June
  2025 and August 2026; no Guild can see them, and the current writer
  creates the records in the loot transaction.
- It deletes guild settings documents and `LootlogConfig` rows whose Discord
  guild has no `Guild` row. Such documents fail the membership check on every
  read and write.
- It drops `UserGameAccountSettings`, `UserGuildTimerSettings`,
  `UserSoundSettings` and `UserTimerSettings`, which settings documents
  replaced, and the legacy `_prisma_migrations` journal. The legacy ORM
  migration `20260724030000_add_user_setting_documents` copied the timer,
  guild timer and sound rows, which received no writes afterwards, and
  `20260910185220_settings_documents_backfill` copied the game account rows.
- It drops indexes that had no scans or are covered by a unique key, and it
  makes the `OrganizationLootRecord.archivedByMemberId` index partial.
  `LootItem.hid` gets a hash index, because only equality lookups read the
  64-character digest; the hash index is a third of the btree size.
- `LootSubmission` loses its unused `id` column, and its unique key becomes the
  primary key. `LootPlayer` gets the key `(lootId, id)`, which serves the
  per-loot reads in insertion order, so the `lootId` index goes.

Deploy the API revision without the legacy settings tables first. An older
revision inserts `LootSubmission.id` and deletes from the dropped tables during
account deletion. Then build and drop the large indexes concurrently, each
statement outside a transaction:

```sql
CREATE INDEX CONCURRENTLY IF NOT EXISTS "LootItem_hid_idx" ON "LootItem" USING hash ("hid");
CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS "LootPlayer_lootId_id_key" ON "LootPlayer" ("lootId","id");
CREATE INDEX CONCURRENTLY IF NOT EXISTS "OrganizationLootRecord_archivedByMemberId_notnull_idx" ON "OrganizationLootRecord" ("archivedByMemberId") WHERE "archivedByMemberId" IS NOT NULL;
CREATE INDEX CONCURRENTLY IF NOT EXISTS "Member_guildId_id_idx" ON "Member" ("guildId","id");
DROP INDEX CONCURRENTLY IF EXISTS "LootItem_hid_lootId_idx";
DROP INDEX CONCURRENTLY IF EXISTS "LootPlayer_lootId_idx";
DROP INDEX CONCURRENTLY IF EXISTS "OrganizationLootRecord_archivedByMemberId_idx";
DROP INDEX CONCURRENTLY IF EXISTS "Member_id_guildId_idx";
DROP INDEX CONCURRENTLY IF EXISTS "UserKillStatsBucket_userId_npcType_periodStart_idx";
DROP INDEX CONCURRENTLY IF EXISTS "NpcKillStatsBucket_guildId_npcType_periodStart_idx";
DROP INDEX CONCURRENTLY IF EXISTS "UserKillStats_userId_idx";
DROP INDEX CONCURRENTLY IF EXISTS "UserKillStats_userId_npcType_idx";
DROP INDEX CONCURRENTLY IF EXISTS "NpcKillStats_guildId_idx";
DROP INDEX CONCURRENTLY IF EXISTS "GuildKillSummary_guildId_idx";
DROP INDEX CONCURRENTLY IF EXISTS "UserSettingDocument_userId_domain_idx";
DROP INDEX CONCURRENTLY IF EXISTS "UserSettings_userId_idx";
DROP INDEX CONCURRENTLY IF EXISTS "Timer_npcId_guildId_idx";
DROP INDEX CONCURRENTLY IF EXISTS "idx_timer_npc_name";
```

A failed concurrent build leaves an invalid index that `IF NOT EXISTS` then
skips. The migration refuses to run on a populated database until the three
loot indexes exist and are valid. Drop an invalid one and build it again.

Then apply the migration with `bun run db:api:migrate:deploy`. Small indexes
are dropped inside it. The key changes on `LootSubmission` and `LootPlayer`
reuse the prebuilt unique indexes, so they only rename them, and they run last
because they lock the loot write path until the commit. Those statements use
`lock_timeout = '3s'`. If a long reader holds either table, the whole migration
rolls back, and it can be run again.

Deleted rows free space inside the tables for new rows; the files do not shrink
until a rewrite such as `pg_repack`.

## Kill statistics on TimescaleDB

`20261003233734_kill_bucket_hypertables` replaces the six kill statistics
tables with `UserKillBucket`, `MemberKillBucket` and `GuildKillBucket` (hourly
buckets) and `UserKillTotal`, `MemberKillTotal` and `GuildKillTotal` (lifetime
totals). Each kill increments the bucket and the total of its scope in one
transaction. Period statistics read the buckets; all-time statistics read the
totals. The new tables have natural primary keys and no surrogate ids. The
totals have no other index and fillfactor 70, so increments are heap-only
tuple updates. Personal rows are keyed by `discordUserId`, the identifier the
old `userId` columns held.

Where the `timescaledb` extension is installed, the migration creates it,
turns the three bucket tables into hypertables with 7-day chunks
and compresses chunks two days after they close, segmented by `discordUserId`
for personal buckets and `guildId` for Guild buckets. The production API
cluster preloads TimescaleDB 2.32.0. The extension is trusted, so the database
owner creates it without superuser rights. PGlite test databases keep plain
tables with the same keys; the queries are the same for both. Integration tests and
the local `lootlog-db` run `timescale/timescaledb:2.32.0-pg18`.

Kills always land in the current hour, so upserts never touch a compressed
chunk. Account deletion deletes buckets by user inside compressed chunks. The
member buckets are segmented by Guild, so the transaction lifts
`timescaledb.max_tuples_decompressed_per_dml_transaction` for itself.

On a local production copy (October 2026, 106 days of buckets) the old tables
took 13 GB without bloat. The buckets take 1.2 GB after compression and the
totals 1.0 GB. Replaying the busiest recorded hour writes 42 MB of WAL instead
of 98 MB, and 172 MB instead of 598 MB right after a checkpoint. Period queries
for the largest Guild take 7–49 ms instead of 43–100 ms; all-time
queries are unchanged.

### Rollout

1. Apply the migration before deploying the API, as usual. It reads the old
   tables without blocking their writers, so the running API keeps counting
   kills. It records the current UTC hour in `KillBucketCutover`, copies the
   buckets before that hour, and copies the totals minus that hour's buckets.
   On the local production copy it took 3.5 minutes.
2. Deploy the API right after the migration. From then on, kills go to the
   new tables only. Until step 3, statistics read by the new API miss the
   kills the older API recorded from the cutover hour onwards.
3. Once no older API process is running, apply
   `20261004005422_kill_bucket_reconcile`. It adds the old buckets from the
   cutover hour onwards, which only the older processes wrote, to the new
   buckets and totals. It also adds kills that committed into the hour before
   the cutover after the copy. It refuses to run while any old bucket was
   written in the last five minutes; the migration journal makes it run once.
4. After step 3 has committed, deploy the API that no longer deletes from the
   old tables during account deletion, then apply
   `20261004010929_drop_old_kill_tables`. Step 3 must come first: it copies
   old buckets into the new tables, so after the new API deletes an account
   only from the new tables, step 3 would restore that account's kills. The
   drop migration refuses to run in the same migration run as step 3 while the
   old buckets hold rows. The deploy must also precede the drop: an API that
   still deletes from the old tables fails every account deletion once they
   are gone. The migration drops the six old tables and `KillBucketCutover`.
   Dropping the old foreign keys takes `ACCESS EXCLUSIVE` locks on `Guild` and
   `Member`; the migration sets `lock_timeout = '3s'`, so a long reader of
   either table rolls it back instead of queueing traffic behind it, and it can
   be run again. On the local production copy the drops took 40 ms and freed
   15 GB.

   If the drop refuses, the API went out before step 3. Delete the old rows of
   the accounts deleted since that deploy (members whose `lastDiscordStatus`
   is `ACCOUNT_DELETED`, by `memberId` and by their `userId`), apply step 3
   with the previous release, and then apply the drop.

After step 4 the API cannot be rolled back to a revision that reads or writes
the old tables. Before step 4, rolling the API back to such a revision leaves
the old tables without the kills the new API recorded.

## Per-character personal kills

`20261016032521_user_character_kills` adds `UserCharacterKillBucket` (hourly
personal kills per Margonem character, a hypertable compressed like
`UserKillBucket`) and `UserKillCharacter` (one row per character with its
latest name, level, profession and icon, its kill count and when tracking it
began). The API increments both in the same transaction and under the same
dedup claim as `UserKillBucket` and `UserKillTotal`, so account-wide totals
are unchanged and a kill reported by two characters of one account within the
dedup window counts once, for the character that reported it first.

The migration only creates empty tables. Kills recorded before the API that
writes them was deployed have no character; they stay in the account-wide
tables, and per-character statistics report history from the user's first
tracked kill. Apply the migration before deploying the API.

Rolling the API back stops new per-character rows but leaves the tables in
place. The older API's account deletion does not clear them, so after rolling
forward, delete their rows for accounts deleted in the meantime.

## Event heroes

`getNpcType` (`@lootlog/domain/npc-type`) makes an NPC of weight 80–89 an
`EVENT_HERO` when Margonem flags its template with `isHeroFromEvent` or its
graphic is in the event directory `hev/`; every such NPC was a `HERO` before.
Event colossi and event monsters, also drawn from `hev/`, keep their type.
`20261102002614_event_heroes` reclassifies the stored rows by the same graphic
rule: kill totals, buckets and activity, `NpcSnapshot`, `Timer` and
`TimerHistoryEntry`. A reclassified revision gets the `snapshotHash` of
`createNpcSnapshotHash` with the new type; one whose observation the new API
already stored as an `EVENT_HERO` revision is merged into it, as in the
relative icon repair.

The kill buckets are compressed hypertables segmented by Guild or user,
and nearly every segment holds an event hero, so the migration lifts
`timescaledb.max_tuples_decompressed_per_dml_transaction` and rewrites most
compressed batches; the compression policy recompresses the chunks later. On
the local production copy (November 2026) it changed 107 revisions, 7,784
timers, 8,065 history entries and about 470,000 bucket rows in under a minute,
and every recomputed hash matched the TypeScript function.

### Rollout

1. Deploy the API that classifies event heroes. Until step 2, statistics,
   timers and loot NPC lists show the same event hero under both types.
2. Apply the migration with `bun run db:api:migrate:deploy` outside peak
   hours; updated rows stay locked until it commits.
3. Rebuild the search indexes with `bun run seed` in `apps/search`: the NPC
   monster key contains the type, so reclassified heroes get new documents.
   Locations and retired drops carried over by the old key return with the
   next monster statistics publication (daily at 05:30), so seed shortly
   before it.
4. Release the Game client that reports `isHeroFromEvent`.

Guilds accept event hero loots by their `EVENT_HERO` loot setting from
step 1 onwards. Most settings match the hero setting; those that differ change
which event hero loots are accepted.

## Document actor columns

`20261102132718_guild_document_discord_actor` renames the `GuildDocument` and
`GuildDocumentHistory` actor columns from `*MemberId` to `*DiscordId`; they
always held the acting User's Discord id, never a `Member.id`. Apply it right
before deploying the API that reads the new names. Between the two steps the
running API fails document requests; no other feature reads these columns.
The HTTP response fields keep their `*MemberId` names.

## Dialog loot NPC repair

Game clients until #1158 (2026-07-23) named a dialog loot after every NPC its
event removed from the map (`npcs_del`), not after the NPC the player talked
to. A Zamrożony czarodziej reward could therefore also name a pickaxe, an ice
pillar or a frost crystal nearby. Current clients send only the dialog's NPC.

`20261106161530_dialog_loot_npc_repair` learns which NPC gives an item from
dialog loots with exactly one NPC. In a dialog loot with several NPCs, the
only monster (name and edition) that gives every item of the loot keeps its
earliest `LootNpc` link and the other links are deleted. Loots where no
monster or several monsters qualify, such as Niewydobyty minerał with Sterta
kości, which share their items, keep every NPC. A repeat run deletes nothing.

On the local production copy (2026-11-06) it repaired 18,721 of 21,018
multi-NPC dialog loots and deleted 19,478 links (11,102 `NPC`, 8,216 `COMMON`,
156 `ELITE3`, 4 `ELITE`); 2,297 stay ambiguous. It reads for about 15 seconds
and locks only the deleted rows. Loot visibility requires every NPC of a loot
to fit a role's levels and types, so roles limited to higher levels now see
these dialog rewards, which the level-0 objects hid. No titan or hero link is
deleted.

Live indexing and the search seed now name a dialog's only NPC as its items'
source. After applying the migration, rebuild the search indexes with
`bun run seed` in `apps/search`: live indexing only adds sources, so the
catalog lists earlier dialog sources only after a rebuild.

## Boss kills across Guilds

`20261107120054_boss_kills` adds `BossKill`: one row per boss kill (the types
in `DROP_SOURCE_BOSS_TYPES`) with the Guilds that recorded it and the
party a report named. Drop rates count each kill, and each copy of an item in
a loot, once across Guilds instead of once per Guild that
recorded it. Every member of a party reports the same kill; the first report
claims `kill:dedup:boss:<world>:<npcId>` in Redis for the kill dedup window
with its time, and each report within the window that counts for its
Guild upserts the row with that time right after the guild kill
write. Adding a
Guild that is already listed changes nothing, so retries and reports
from several members count the kill once. A party fills in only a kill that
has none.

The table is a hypertable on `killedAt` with 7-day chunks, compressed two
days after they close and segmented by `world`, where TimescaleDB is
installed. Upserts land within the dedup window, so they never touch a
compressed chunk.

The migration creates an empty table; existing kill buckets cannot tell
which Guilds' kills were the same fight, so nothing is copied. Drop
rates count kills and loots from the first boss kill on, and each boss shows
rates again once it has 100 kills there. Apply the migration before deploying
the API. Until the table exists the API logs each failed boss kill write and
still counts the kill for the Guild.

`20261107120709_drop_guild_kill_party` drops the party columns
`20261107110054_guild_kill_party` added to `GuildKillBucket`; `BossKill` holds
each boss kill's party instead. Apply it only once no API that writes those
columns runs, on every environment after the API from
`20261107120054_boss_kills` is deployed there. Dropping a column of the
compressed hypertable does not rewrite its chunks.

## Loot facts on Guild records

`OrganizationLootRecord` carries `lootWorld` and `lootCreatedAt`, the two
immutable loot facts the loot list filters on, so the page selection reads one
table instead of joining `Loot` (the join was 80% of the buffers of a page).
Both columns are `NOT NULL`, the API writes them in the transaction that
accepts a loot, and `OrganizationLootRecord_guildId_archivedAt_world_lootId_idx`
replaces `OrganizationLootRecord_guildId_archivedAt_lootId_idx`.

Production went through this on 2026-11-11 in four steps: the nullable columns
(`20261111090400_loot_record_world_denormalization`), a windowed backfill of
15.8M records (about 15 minutes), the index built concurrently, and
`20261111090416_loot_record_facts_required`. A database that is restored from
an older backup and holds loots needs the same order, because the runner
applies all pending migrations in one transaction and the second one fails,
rolling the first back, while any record misses its facts or the index does
not exist:

1. Apply only the first migration, then deploy the API.
2. Fill the facts in windows, newest first, each its own transaction. Repeat
   the statement for lower `lootId` ranges until it updates no row. Do not
   build the index first: updating an indexed column rewrites every index of
   the table.

   ```sql
   UPDATE "OrganizationLootRecord" r
   SET "lootWorld" = l."world", "lootCreatedAt" = l."createdAt"
   FROM "Loot" l
   WHERE l."id" = r."lootId"
     AND r."lootId" BETWEEN <lower> AND <upper>
     AND (r."lootWorld" IS NULL OR r."lootCreatedAt" IS NULL);
   ```

3. Build the index outside a transaction, then analyze:

   ```sql
   CREATE INDEX CONCURRENTLY IF NOT EXISTS "OrganizationLootRecord_guildId_archivedAt_world_lootId_idx" ON "OrganizationLootRecord" ("guildId","archivedAt","lootWorld","lootId" DESC NULLS LAST);
   ANALYZE "OrganizationLootRecord";
   ```

4. Apply the second migration. It validates the facts without blocking writes,
   sets both columns `NOT NULL` and drops the unused old index (839 MB).

### After a bulk rewrite

Rewriting every row of a table leaves dead tuples. Autovacuum cleaned them
within minutes in production (104 left), and the planner statistics came from
the `ANALYZE` after the index build, so `VACUUM (ANALYZE)` was not needed. Run
`VACUUM (ANALYZE) "OrganizationLootRecord"` after a bulk rewrite only where
autovacuum is off or lagging: `ANALYZE` refreshes the statistics the planner
uses to choose the new index, and `VACUUM` refreshes the visibility map that
index-only scans rely on.

Neither returns space to the operating system. After the backfill the table
and its indexes took 4.5 GB, about 1 GB more than freshly built copies would.
That is free space inside the heap and in the three indexes the rewrite
touched, which later inserts reuse. To shrink them, rebuild the indexes
without blocking writes:

```sql
REINDEX INDEX CONCURRENTLY "OrganizationLootRecord_guildId_lootId_key";
REINDEX INDEX CONCURRENTLY "OrganizationLootRecord_lootId_idx";
REINDEX INDEX CONCURRENTLY "OrganizationLootRecord_pkey";
```

Each needs room for a second copy of the index while it runs.

## Ordered loot page index

`20261112085427_loot_record_active_world_index` replaces
`OrganizationLootRecord_guildId_archivedAt_world_lootId_idx` with
`OrganizationLootRecord_guildId_world_lootId_active_idx`, a partial index on
`("guildId", "lootWorld", "lootId" DESC) WHERE "archivedAt" IS NULL`. The old
index could not return records in the page's `ORDER BY "lootId" DESC`:
`"archivedAt" IS NULL` on a key column is not an equality for ordering, and
its `NULLS LAST` did not match `DESC`. Because the planner also estimates
`guildId` and `lootWorld` as independent (433 rows instead of 94,157 for one
Guild), it read and sorted the Guild's whole world history for
every page. On production a legendary page of the largest inferno Guild
took 1.87 s and 1.36M buffers this way, and 13 ms and 2,587 buffers once the
scan followed `lootId`. The loot page queries were 36% of the database's
execution time on 2026-11-11.

In Drizzle, `.desc()` on an index column emits `DESC NULLS LAST`. An index meant
to serve a query's `orderBy(desc(column))` needs `.desc().nullsFirst()`.

Like the previous loot index, build it before the migration on a populated
database, outside a transaction:

```sql
CREATE INDEX CONCURRENTLY IF NOT EXISTS "OrganizationLootRecord_guildId_world_lootId_active_idx" ON "OrganizationLootRecord" ("guildId","lootWorld","lootId" DESC) WHERE "archivedAt" IS NULL;
```

The migration stops the deploy while the index is missing, then drops the old
index. A database restored from a backup taken before 2026-11-11 applies the
loot facts steps above first, then this build.

## Deferred member kill purge

`20261112093316_member_kill_purge` adds `MemberKillPurge`, one row per member of
a deleted account. `MemberKillBucket` compresses by `guildId`, so deleting one
member's rows decompresses the Guild's segment in every chunk they
touch. For the largest Guild on the local production clone that was
212 MB of WAL in one transaction; on production on 2026-11-11 the request ran
for about 200 s, failed, and its retries wrote about 6.6 GB of WAL during the
peak.

`DELETE /users/@me` now returns 202. It deletes personal kills (compressed by
`discordUserId`, so TimescaleDB drops whole batches without decompressing),
`MemberKillTotal`, and member buckets from the current hour, and records the
start of that hour as the purge's `before`. Every API replica runs the purge
hourly from 02:30 to 05:30 UTC and claims no new member after 45 minutes,
so the last run ends off peak. It leases one member, reads which 7-day chunks
hold that member's buckets older than `before`, and deletes each chunk in its
own transaction (about 13 MB of WAL and 80 ms per chunk for the same member).
Buckets from the current hour onward are never purged, so kills recorded after
a returning member is reactivated survive.

Apply the migration before deploying the API. Rolling the API back leaves
pending purges unprocessed and their compressed rows in place; process them by
rolling forward again.

## Loot NPC filter index

The loot list's NPC filter used a correlated `EXISTS` per scanned record. A
rarely looted NPC on a busy world therefore walked the Guild's whole
world history: on a local production copy, a legendary page of four titan
snapshots (17,056 `LootNpc` rows) on the largest thantos Guild (123,894
records) read 1.02M buffers in 2.7 s. The filter now reads the chosen NPCs'
loot ids first (`"lootId" = ANY(ARRAY(SELECT ...))`) and probes the records by
key: 12 ms warm. The NPC summary of the same filters went from 1.4–2.2 s to
4–33 ms.

`20261113131207_loot_npc_snapshot_loot_index` replaces
`LootNpc_npcSnapshotId_idx` with `LootNpc_npcSnapshotId_lootId_idx` on
`("npcSnapshotId", "lootId")`, so that read is index-only. Without it the most
looted NPC (231k rows) fetched 77k heap blocks and an unfiltered page took
170–330 ms instead of 15–25 ms; the previous form needed 1 ms there, because
its descending scan stops early when the NPC is dense. The index is 424 MB
instead of 132 MB locally: the single-column index deduplicates its keys.

Build it before the migration on a populated database, outside a transaction:

```sql
CREATE INDEX CONCURRENTLY IF NOT EXISTS "LootNpc_npcSnapshotId_lootId_idx" ON "LootNpc" ("npcSnapshotId","lootId");
```

The migration stops the deploy while the index is missing, then drops the old
index. An older API revision keeps working with either index.

## Personal loot statistics

Apply `20261217121710_loot_player_period` before deploying the new API. The
migration replaces the player snapshot index with one covering the timestamp
and loot id. On large databases the migration stops unless the new index is
valid. The following commands run outside the migrator, with psql autocommit
enabled. Allow space for the rewritten rows, WAL and both indexes. Monitor
replica lag and pause between batches if needed.

First add the nullable column with a short lock timeout. Retry if the lock
is busy.

```sql
SET lock_timeout = '3s';
ALTER TABLE "LootPlayer" ADD COLUMN IF NOT EXISTS "lootCreatedAt" timestamp(3);
RESET lock_timeout;
```

Copy the original timestamps in batches of 10,000 loot ids. The primary key
starts with `lootId`. Each batch commits independently and can be replayed.

```sql
\set ON_ERROR_STOP on
SELECT format(
  'UPDATE "LootPlayer" p SET "lootCreatedAt" = l."createdAt"
   FROM "Loot" l WHERE p."lootId" = l.id AND p."lootCreatedAt" IS NULL
   AND p."lootId" BETWEEN %s AND %s', lo, lo + 9999
)
FROM generate_series(
  (SELECT min("lootId")::bigint FROM "LootPlayer"),
  (SELECT max("lootId")::bigint FROM "LootPlayer"), 10000
) AS lo
\gexec
VACUUM (ANALYZE) "LootPlayer";
```

Build the replacement before running the migration. If a failed build left
an invalid index, drop that invalid index concurrently before retrying.

```sql
CREATE INDEX CONCURRENTLY IF NOT EXISTS "LootPlayer_playerSnapshotId_lootCreatedAt_lootId_idx"
  ON "LootPlayer" ("playerSnapshotId", "lootCreatedAt", "lootId");
```

The migration drops the old index. Once all writers are upgraded, repeat
the batch step for rows inserted during rollout. Older writers and rollbacks
can leave nulls. Those rows still use the original loot timestamp and cost
an extra lookup until backfilled. Leave the column and index in place on
application rollback.

## Loot statistics time index

`20261219105556_loot_statistics_time_brin` filters statistics by the time the
loot dropped. The feed uses the time the Guild recorded it. The two
timestamps can differ. The new BRIN covers the former and uses 616 KiB on a
local copy with 17.2 million records.

On a populated database, run this statement outside a transaction before
deploying the migration.

```sql
CREATE INDEX CONCURRENTLY IF NOT EXISTS "OrganizationLootRecord_lootCreatedAt_brin_idx" ON "OrganizationLootRecord" USING brin ("lootCreatedAt") WITH (pages_per_range=16, autosummarize=on);
```

The migration checks for an invalid index and requires a prebuilt index above
100,000 estimated rows. If a failed build left an invalid index, run
`DROP INDEX CONCURRENTLY "OrganizationLootRecord_lootCreatedAt_brin_idx"`
before retrying. The index can stay in place on application rollback.

## User feed record index

`GET /users/@me/feed` selects the user's Guild loot records from the
last 24 hours. `OrganizationLootRecord` had no index on `"createdAt"`, so the
query bitmap-scanned every record of the user's Guilds and filtered the
day out of them: on a local production copy, a member of ten Guilds
(1.08M records, 1,909 of them recent) read 152k buffers and spent 400 ms of a
470 ms query there. Production measured p50 430 ms and p99 2.3 s.

`20261113183419_loot_record_created_at_brin` adds
`OrganizationLootRecord_createdAt_brin_idx`, a BRIN index on `"createdAt"`
(`pages_per_range = 16`, `autosummarize = on`). Records are appended in
creation order, so the recent ones sit in a few hundred heap pages: the same
query takes 110 ms and the index is 320 kB. A btree on
`("guildId", "createdAt") WHERE "archivedAt" IS NULL` reached 67 ms but is
748 MB. Ranges not yet summarized are always read, so a lagging summary costs
time, never rows.

Build it before the migration on a populated database, outside a transaction:

```sql
CREATE INDEX CONCURRENTLY IF NOT EXISTS "OrganizationLootRecord_createdAt_brin_idx" ON "OrganizationLootRecord" USING brin ("createdAt") WITH (pages_per_range=16, autosummarize=on);
```

The migration stops the deploy while the index is missing or invalid. A failed
concurrent build leaves an invalid index; drop it before building it again:

```sql
DROP INDEX CONCURRENTLY IF EXISTS "OrganizationLootRecord_createdAt_brin_idx";
```

An older API revision keeps working with or without the index.

## Loot list facts on Guild records

The loot list tested its rarity filter, its NPC type filter and the NPC
visibility rule with correlated subqueries on `LootItem`/`ItemSnapshot` and
`LootNpc`/`NpcSnapshot` for every record a page scanned. On production
(2026-11-15) the page with a rarity filter averaged 257 ms and 197k buffers per
call, 8.1% of the database's execution time, and the page with visibility alone
51k buffers.

`OrganizationLootRecord` now carries the three facts, written in the
transaction that accepts a loot (`guildLootRecordFactsOf` in
`src/loots/loot-record-facts.ts`):

- `lootRarityMask` (`smallint`): one bit per rarity its items have, `UNIQUE` 1,
  `HEROIC` 2, `LEGENDARY` 4, `UPGRADED` 8. The filter is
  `("lootRarityMask" & <mask>) <> 0`.
- `npcTypeMask` (`smallint`): one bit per type its NPCs have, `COMMON` 1,
  `ELITE` 2, `ELITE2` 4, `ELITE3` 8, `HERO` 16, `EVENT_HERO` 32, `TITAN` 64,
  `COLOSSUS` 128, `NPC` 256, `HERO_TRACKER` 512. The filter is the same mask
  test.
- `npcVisibility` (`int4multirange`): one integer per NPC, its level plus
  1,000,000 for a hero or event hero and 2,000,000 for a titan. An NPC without
  a level or type, and a loot without NPCs, is `-1`, which no role grants. A
  member's readable roles become ranges the same way, and the rule "every NPC
  is covered by some role" is `"npcVisibility" <@ <granted ranges>`. Unlike a
  minimum and maximum level, this stays exact for a member whose roles cover
  disjoint level ranges.

`OrganizationLootRecord_guildId_world_lootId_page_active_idx` replaces
`OrganizationLootRecord_guildId_world_lootId_active_idx` and adds the three
columns as trailing keys, so a page that rejects most records is an index-only
scan. Every query that tests loot visibility reads the column: the list, loot
details, the NPC summary, statistics, the user feed, allocation and
notification history.

The item filter (`itemNames`) starts from the chosen snapshots' rows in
`LootItem_itemSnapshotId_lootId_idx`, as the NPC name filter already did,
instead of testing each scanned record. With visibility now a cheap test the
planner otherwise walked the Guild's whole history for an item it holds
once.

Measured on a local production copy, on a table holding the three largest
Guilds' 1,132,426 records, pages of 26 ids for the largest one (414,908
records, 354,120 on its largest world), warm cache. "Before" is the subqueries
with the index they used, "after" these columns and this index:

| Page                                         | Before              | After               |
| -------------------------------------------- | ------------------- | ------------------- |
| member limited to levels 0-100               | 801k buffers, 2.7 s | 65 buffers, 0.04 ms |
| the same without a world                     | 919k, 2.0 s         | 158, 0.3 ms         |
| legendary                                    | 9.7k, 44 ms         | 310, 0.1 ms         |
| titans, member with the titan grant          | 274k, 540 ms        | 14k, 2.9 ms         |
| titans, member without it (matches nothing)  | 3.5M, 4.2 s         | 156k, 37 ms         |
| item the Guild holds 20 times                | 154k, 35 ms         | 3.2k, 2.4 ms        |
| item with 263k rows everywhere, levels 0-100 | 319k, 1.5 s         | 840, 31 ms          |
| the same item, member who sees every loot    | 40k, 9 ms           | 840, 33 ms          |
| NPC name with 109k rows everywhere           | 715, 17 ms          | 544, 14 ms          |

The last item row is the cost of the array form: it reads every loot of the
snapshots before probing, so a snapshot that is common everywhere pays for its
global row count (549k rows for the most common item) where the scan used to
stop at the first 26 matches. In exchange the worst case is bounded: with the
columns in place and the correlated item test, the planner walked the whole
history for an item held 20 times (383k buffers without a world). Buffer counts
of the index-only scans include a visibility map page pin per heap block
change; the times show their real cost.

The new rule returned the same records as the previous subqueries for three
role shapes over all 414,908 records of the largest Guild, and the
backfill wrote the same rarity mask and visibility as that comparison used. The
index measured 95 MB there against 54 MB for the one it replaces. These are
local measurements, not production latency.

A loot's items and NPCs do not change after acceptance, and snapshots are
immutable revisions. A data migration that deletes or relinks `LootItem` or
`LootNpc` rows, or changes the rarity, type or level of a stored snapshot,
must rewrite the three columns of the affected records in the same migration;
`refreshGuildLootRecordFactsSql` in `test/loot-fixtures.ts` renders the
statement.

### Rollout

Production went through this on 2026-11-18 in five steps: the nullable columns
(`20261118151009_loot_record_list_facts`), a windowed backfill of 16.0M
records, the validated constraint, the index built concurrently with a vacuum,
and `20261118151017_loot_record_page_index`. In the first minutes afterwards
the page selection averaged 0.8 ms and 388 buffers per call with no statement
over 24 ms, against 14.5 ms and 10k buffers, with 20 statements over 1 s, for
the form it replaced since that morning. The index took 1.3 GB.

A database that is restored from an older backup and holds loots needs the same
order, because the runner applies all pending migrations in one transaction
and the second one refuses to run until steps 2-4 are done:

1. Apply only the first migration, then deploy an API revision that writes the
   three columns. Wait until no older API replica is running.
2. Fill the facts in windows of about 50,000 `lootId`, newest first, each its
   own transaction, until no record misses them. The backfill script was
   removed after the rollout; the statement is the one the test fixtures
   render, limited to a window and to the records still missing a fact:

   ```sh
   cd apps/api
   bun --conditions=development -e 'import { refreshGuildLootRecordFactsSql } from "./test/loot-fixtures.ts"; console.log(refreshGuildLootRecordFactsSql)'
   ```

   ```sql
   <rendered statement>
   WHERE "lootId" BETWEEN <lower> AND <upper>
     AND ("lootRarityMask" IS NULL OR "npcTypeMask" IS NULL OR "npcVisibility" IS NULL);
   ```

   Do not build the index first: updating an indexed column rewrites every
   index of the table. On a local production copy 1.13M records took 58 s.

3. Prove that no record misses its facts. Run the two statements separately,
   not in one transaction: the first takes `ACCESS EXCLUSIVE` only for an
   instant, and the second scans under `SHARE UPDATE EXCLUSIVE`, which lets
   reads and loot submissions through. In one transaction the scan would run
   under the first statement's lock.

   ```sql
   SET lock_timeout = '3s';
   ALTER TABLE "OrganizationLootRecord" ADD CONSTRAINT "OrganizationLootRecord_listFacts_present" CHECK ("lootRarityMask" IS NOT NULL AND "npcTypeMask" IS NOT NULL AND "npcVisibility" IS NOT NULL) NOT VALID;
   ALTER TABLE "OrganizationLootRecord" VALIDATE CONSTRAINT "OrganizationLootRecord_listFacts_present";
   ```

   From the first statement on, a record without its facts is rejected, so an
   API that does not write them fails every loot submission. If the validation
   finds a record, repeat step 2 and validate again.

4. Build the index outside a transaction, then vacuum and analyze. The vacuum
   matters here: the backfill rewrote every row, and until the visibility map
   is rebuilt the index-only scan fetches a heap row per record it rejects.

   ```sql
   CREATE INDEX CONCURRENTLY IF NOT EXISTS "OrganizationLootRecord_guildId_world_lootId_page_active_idx" ON "OrganizationLootRecord" ("guildId","lootWorld","lootId" DESC,"lootRarityMask","npcTypeMask","npcVisibility") WHERE "archivedAt" IS NULL;
   VACUUM (ANALYZE) "OrganizationLootRecord";
   ```

5. Apply the second migration. With the constraint validated, it sets the
   columns `NOT NULL` without scanning the table and drops the constraint and
   the old index.

The backfill left the unique `(guildId, lootId)` index and the `lootId` index
at twice their size. `REINDEX INDEX CONCURRENTLY` on each brought them from
1212 MB to 620 MB and from 638 MB to 320 MB; see "After a bulk rewrite" above.

## Loot draw announcements

`20261122140447_loot_draw_notifications` adds `LOOT_DRAW_RESOLVED` to
`NotificationTriggerType`, and `20261122144839_loot_draw_announcement_outbox`
creates `LootDrawAnnouncementOutbox`. A draw or
a void inserts its row in the same transaction, and the API's background
worker publishes `notifications.loot-draw.resolved` from it, retrying while
RabbitMQ is unavailable. The notification consumer keys its jobs by
`loot-draw:<drawId>:<DRAWN|VOIDED>`, so a replayed row sends nothing twice.
Apply both migrations before deploying the API revision that writes them.

## Stale fight loot NPC repair

From 23:00 to 01:00 UTC on 2026-07-21/22 some game clients named a fight loot
after the NPCs of the party's previous battle. A party that killed Zorin and
then Furion recorded Furion's loot as Zorin's, so Zorin's wiki page listed
Furion's items with no drop rate. On the local production copy no other day
has more than 15 fight loots whose NPCs were never recorded at the loot's
location; that night has 45.

`20261215120000_stale_fight_loot_npc_repair` looks only at fight loots of that
window that name a fight source: their only NPC, or their only boss. A loot is
stale when its source is the source of at most two other fight loots at the
loot's location. Its NPCs are replaced by the only monster that is the source
of more than two other loots there and has dropped every item of the loot in
another fight. That monster's snapshot is the one of its loot at the same
location nearest in time. The repair refreshes `npcTypeMask` and
`npcVisibility` of the loot's Guild records, so role visibility follows
the new monster. Loots with no such monster, or several, keep their NPCs, and
a repeat run changes nothing.

On the local production copy (2026-11) it relinked 67 loots across 26 worlds,
such as Błysk sopli lodu from Zorin to Furion and Oczko Ziuggraela from
Lusgrathera Królowa Pramatka to Ziuggrael Strażnik Królowej, and refreshed 63
Guild records. It ran for 37 seconds, reading `Loot` and `LootNpc`
once, and locks only the relinked rows.

The catalog keeps every drop source it has seen, so a replay alone leaves the
stale sources in place. After applying the migration, rebuild the catalog's
items: delete every `CatalogItem` row in the catalog database, run
`bun run catalog:replay` in `apps/api`, then `bun run projection:rebuild` in
`apps/catalog`. The wiki reads Meilisearch, which keeps the previous
documents until the replay rewrites them and the rebuild swaps the index.
Drop rates, retired drops and revisions arrive on their own queues and apply
only to items already indexed, so items the replay had not indexed yet get
them from the next daily statistics run.
