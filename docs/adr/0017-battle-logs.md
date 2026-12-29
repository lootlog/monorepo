# 0017. Battle logs

Status: accepted

## Context

The battlelog service stores every battle the Game client submits and serves
lists, analytics and public battle links. The client retries submissions and
Margonem resends whole battles after a reload, so each battle and finishing
blow must be stored once, and no side effect may abort an accepted battle.

Battles live in TimescaleDB hypertables partitioned by UUIDv7 battle id, with
older chunks compressed. Queries and deletions must respect compression
quirks, partition-key comparisons and planner behaviour. Battles saved before
UUIDv7 ids lost their timelines with the R2 bucket, but keep their records,
statistics and UUIDv7 links. Pre-UUIDv7 links are retired.

## Decisions

### Battle identity

- **`createBattleId`** (`apps/battlelog/src/battles/battle-id.ts`): a battle id is a UUIDv7 whose first 48 bits are `createdAt` in Unix milliseconds, enforced by the database, so ordering by id orders battles by save time and the id serves as the hypertable partition key.
- **`boundaryId`** (`apps/battlelog/src/battles/battle-id.ts`): time bounds on battle ids are the smallest or largest UUIDv7 of a millisecond (`firstBattleIdAt`, `lastBattleIdAt`), because TimescaleDB compares its UUID partition column only with UUIDv7 values.
- **`BattlePathParams`** (`apps/battlelog/src/http-api/contracts/shared.ts`): validate UUIDv7 at the HTTP boundary so invalid keys never reach the hypertable. Such a request answers 400; the Web battle routes (`rethrowBattleRouteError`) show it as not found, because the id is their only input and a retry cannot succeed.

### Storage layout

- **Hypertables** (`apps/battlelog/src/database/schema.ts`): `battles` and `battle_timelines` are partitioned by battle id and created by the migration, because the Drizzle schema cannot express hypertables.
- **`encodeBattleEvents`** (`apps/battlelog/src/battles/battle-timeline.ts`): a timeline stores only the Margonem events the client submitted, as zstd-compressed JSON (about a third smaller than jsonb with TOAST); parsed moves and the timeline view are derived on read.
- **`getSource`** (`apps/battlelog/src/battles/battle-timeline-read.ts`): `battle_timelines` is the only source of battle events; a legacy battle without a row answers its timeline and raw views with 404, and the Web app shows its summary with the timeline marked unavailable.
- **`battleWarriorFilters`** (`apps/battlelog/src/database/schema.ts`): duplicates filterable warrior columns keyed by owner with a covering primary key, because `battle_warriors` can only be read per battle. Rows are written and removed with their `battle_warriors` row and never change.

### Submission idempotency

- **`createBattle`** (`apps/battlelog/src/battles/submission/battle-creation.ts`): a `battle_submissions` row claims the battle id first; a concurrent retry that loses the claim reads the winner's battle, so retries never create duplicates. The Redis lock serializes matching submissions. Within ten seconds a second submission ID can refer to the same battle. INSERT SELECT records that alias while FOR KEY SHARE prevents concurrent deletion from orphaning it. Retries resolve through PostgreSQL for the full submission retention period. The character upsert beside it logs and absorbs its own failures, so it can never abort the transaction and lose an accepted battle.
- **`battleSubmissions`** (`apps/battlelog/src/database/schema.ts`): submission ids live in a plain table because a unique index on a hypertable must contain the battle id.
- **`createKillFingerprint`** and **`recordWeaponKills`** (`apps/battlelog/src/battles/weapon-kills/weapon-kills.ts`): weapon kills are fingerprinted by hashing the battle log up to the finishing blow, so a truncated log, the whole log and Margonem's resend agree. The server derives blows from the log, the client only names the weapon, and a re-submitted blow keeps its first weapon.
- **`weaponKills`** (`apps/battlelog/src/database/schema.ts`): a weapon's kill counter is the count of its rows for its current owner, so a weapon that changes hands starts from zero.

### Query planning

- **`makeBattleReadBudget`** (`apps/battlelog/src/database/battle-read-budget.ts`): use a parameterized `SELECT set_config` to set the transaction timeout. Drizzle requires a FROM source for a select query and PostgreSQL SET does not bind parameters.
- **`findReadableBattle`** (`apps/battlelog/src/battles/catalog/battle-catalog.ts`): compressed `battles` chunks are segmented by owner, so a lookup by ID alone filters the batches of every owner in the chunk and its cost grows with the number of owners. Look first under the reader and the owner recorded in `battle_timelines`, whose primary key is the battle ID. Battles saved before `battle_timelines` have no recorded owner, so a reader other than the owner needs the second, ID-only lookup, as does a missing battle. A private battle read through a public link also falls through to it, so both 404 answers run the same queries.
- **`paginateBattles`** counts the authenticated owner's matching rows only on request. The page and requested total use one repeatable-read snapshot so concurrent writes cannot change the count between the two reads.

- **`source`** (`apps/battlelog/src/battles/analytics/battle-analytics-query.service.ts`): resolve both participants from the owner's covering index on `battle_warrior_filters`. The user lateral inner join already requires a selected participant. Only the PH filter needs a separate existence check because any selected character can earn PH. Profession statistics read the opponent's profession from the same covering index as the combat profile. Adding profession cost 7 MiB on the local history and avoids scattered heap reads.
- **`duelResults`** (`apps/battlelog/src/battles/analytics/battle-analytics-query.service.ts`): battle records read one covering-index range of the owner's participants, bounded by the same battle ID range as the history, instead of probing it twice per duel. OFFSET 0 is load-bearing: without it PostgreSQL returned to one probe per duel for owners with 39,000 battles or more. Test the selected characters after the join, because filtering the scan by character underestimates its rows and also brings the probes back. The PH flag and the opponent's level are window values of that scan, so those filters add no probes. For an owner with 38,769 battles the read fell from 195,733 to 3,696 buffers. The other statistics keep the lateral `source`: joining its participants as ranges read the history twice and was slower with a warm cache.
- **`getBattleRecords`** computes streaks, duration averages and both extremes from the same duel scan. Window functions group consecutive results by the number of opposite results since the latest battle. PostgreSQL ordered aggregates break duration ties by battle ID so the shortest link points to the earliest tie and the longest to the latest.
- **`getCombatProfile`** aggregates the panel summary in PostgreSQL. The selected character comes from the same owner-scoped participant lookup as other statistics. The covering index on `battle_warriors` lets PostgreSQL read combat counters without fetching wide warrior rows on all-visible pages.
- **`historyRead`** (`apps/battlelog/src/battlelog-application.ts`): the combat profile, profession breakdown and opponent records can touch scattered warrior rows or cold index pages. Give these reads two separate permits, ten seconds per statement and 25 seconds total including queueing. Their cache lock lasts 30 seconds to cover loading and serialization. Ordinary reads retain both permits and their three-second budget.
- **`getHeadToHead`** (`apps/battlelog/src/battles/analytics/battle-analytics-read.service.ts`): keeps window-function rows narrow and resolves presentation data and statistics only for each opponent's latest record. The same partition sums ranked deltas for Discord, preserving the difference between a zero total and no rating. This avoids a second full opponent ranking for every Discord lookup. The lateral warrior snapshot uses OFFSET 0 to keep PostgreSQL probing the selected battle and warrior key. Flattening it can scan a frequent opponent across all owners before applying the owner filter.
- **Analytics source filters** (`apps/battlelog/src/battles/analytics/battle-analytics-query.service.ts`): exclude unfinished battles with `unfinished IS DISTINCT FROM true`, because chunks compressed before the column existed hold only its default and TimescaleDB 2.24 fails vectorized boolean filters on them. Teams 0/0 cannot replace the flag, since draws are stored that way too.
- **`getCharacterIds`** (`apps/battlelog/src/battles/analytics/battle-analytics-query.service.ts`): is not cached separately inside analytics, because the outer cache owns the result and a nested cache generation could advance while the lookup reads an older repeatable-read snapshot.
- **`warriorExists`** (`apps/battlelog/src/battles/battle-warrior-query.ts`): correlates the EXISTS on the battle owner and wraps it with OFFSET 0 so PostgreSQL does not flatten it into a scan of every owner's warriors.
- **`latestBattleWarrior`** (`apps/battlelog/src/battles/catalog/battle-metadata.service.ts`): keeps the join inside LIMIT with OFFSET 0 so it runs battle-first, and an incomplete newest battle cannot hide the character's last recorded level and profession.
- **`minLevel`** and **`maxLevel`** (`apps/battlelog/src/battles/catalog/battle-list-filter.service.ts`): level bounds equal to the default 1–500 range are dropped, because they exclude nothing yet make the EXISTS probe warriors once per battle.

### Read caching

- Five-minute, owner-scoped entries cover repeated history aggregates. A successful write drops the owner generation, so a concurrent fill cannot repopulate the new generation. Generation markers expire after one hour of existence. Reading a generation that lacks an expiry sets its TTL.
- Opponent standings share one aggregate across pages, sort orders, minimum counts and name searches. Apply these filters after reading the aggregate. A single opponent's history reads the page directly, counting only when requested. A preview needs at most one extra result to determine whether there is another page.
- Character metadata, seasons and timeline views read from their sources. The panel reuses character and season data within a session. On the local compressed history, reading and decoding cached timelines took about as long as recomputing them. Raw moves stay available independently of chart computation.

### Deletion

- **`makeBattleDeletion`** and **`removeBattles`** (`apps/battlelog/src/battles/deletion/battle-deletion.ts`): deletion removes a battle's rows from every table in one transaction, since they have no foreign keys or cascades.
- **`removeBattles`** (`apps/battlelog/src/battles/deletion/battle-deletion.ts`): sets `timescaledb.max_tuples_decompressed_per_dml_transaction` to 0 for its transaction, so deleting a whole owner removes compressed batches without hitting the decompression limit.

### HTTP contract

- **`withJsonBody`** and raw handlers (`apps/battlelog/src/http/battlelog-http.ts`): battle creation, battle update, weapon-kill recording and internal user-data deletion check authentication or the cleanup credential before decoding the body, and decode with domain schemas that normalize incomplete warrior snapshots the published DTO cannot describe.
- **`withJsonBody`** rejects unknown payload fields, including obsolete weapon kill proof fields.
- **`updateBattle` and `deleteBattle`** match both the battle ID and authenticated owner in the write statement. Missing and foreign records return 404. Successful deletion returns 204.
- **`readableBattle`** checks visibility on the same row used for the response, before loading stored events.
- **Battle representations** share one detail schema for signed-in and public routes. Both omit the uploader and account IDs. The list selects only fields needed by list clients and the internal RPC projections. A visibility change returns only the new visibility from the write statement.
- **`OptionalWarriorsRecordSchema`** (`apps/battlelog/src/battles/submission/create-battle.ts`): an incomplete warriors record decodes to a missing key rather than an undefined value, because the stored timeline encodes events as JSON values.
- **Optional response fields** (`apps/battlelog/src/battles/analytics/battle-analytics-paging.service.ts`, `apps/battlelog/src/battles/analytics/pagination.service.ts`): are spread only when present (`...(cond && {...})`), because the contracts declare optional keys and reject a key present with an undefined value.

## Consequences

- Every new battle table must be partitioned by battle id, and every query bound on time must use UUIDv7 boundary ids.
- Filters on columns added after compression started must tolerate default-only compressed chunks; new boolean filters need a check against TimescaleDB's vectorized path.
- Stop old instances before dropping `battle_legacy_ids`. Existing battles retain their UUIDv7 IDs and can be shared again from history.
- Planner fences such as OFFSET 0 are load-bearing; removing one needs a measured plan on production-sized data.
- New battle side effects must not run inside the creation transaction unless their failure is absorbed.
