# Contributing to Lootlog

Lootlog accepts bug fixes, documentation improvements, performance work, and
features that fit the product direction. Read [`AGENTS.md`](AGENTS.md) before
proposing a large change.

The [Code of Conduct](CODE_OF_CONDUCT.md) applies to every project space.

## Report problems

Search existing issues before opening a new one. A useful bug report includes:

- a specific title;
- reproduction steps;
- observed and expected behavior;
- app and client versions;
- browser, installation method, Margonem interface, and OS when relevant;
- screenshots or recordings that do not expose private Organization data.

Report vulnerabilities privately through
[GitHub Security Advisories](https://github.com/lootlog/monorepo/security/advisories/new).
Do not open a public security issue.

## Propose changes

A large feature proposal should state:

- the user problem;
- the affected product pillar;
- whether it is core, supporting, experimental, or deprecated;
- expected usage and success measure;
- performance, security, data, infrastructure-cost, and migration impact;
- why an existing feature or external tool does not already solve the problem.

The project owner decides product direction and roadmap. Merging an experiment
does not guarantee permanent public support.

## Local setup

Requirements:

- Node.js 26.8.2
- Bun 1.4.5
- Docker with Docker Compose

```bash
git clone https://github.com/lootlog/monorepo.git
cd monorepo
bun install
bun run env:generate
docker compose up -d
bun run db:api:migrate:dev
bun run db:activity:migrate:dev
bun run db:auth:migrate:dev
bun run db:catalog:migrate:dev
bun run db:battlelog:migrate:deploy
bun run dev
```

The app is normally already running in the maintainer environment. Agents must
not start another copy unless asked.

## Work on the developer portal

The portal serves API key management, integration guides, and API reference.
Write portal copy and integration documentation in English; player-facing
documentation remains Polish. Integration guides live in
`apps/developer/content/docs`. Keep repository setup and contributor instructions
in this guide instead of publishing them as integration steps.

In local development, Traefik serves the portal at `http://localhost/developer`,
with Vite on port 3004. You can also open
`http://localhost:3004/developer/` directly. After changing Traefik routing, run
`docker compose restart traefik` if the old routes remain active.

Production builds default to `/` for the dedicated portal domain. To build for a
different mount path, pass `BASE_PATH` through Turbo:

```bash
BASE_PATH=/developer/ bunx turbo run build --filter=@lootlog/developer --env-mode=strict
```

The Developer build hashes `BASE_PATH` and receives it in strict environment mode,
so builds for different paths use separate cache entries. The deployment's proxy
and static asset routing must match the chosen path; this variable does not
configure either of them. Omitting it preserves the build default `/` and the
local Vite default `/developer/`.

## Make a change

- Follow the root `AGENTS.md` and effective Oxlint configuration.
- Use Oxfmt rather than hand-formatting generated style changes.
- Add or update tests for behavior changes.
- Preserve protected contracts or include an explicit migration.
- Do not bypass hooks with `--no-verify`.

Common checks:

```bash
bun run lint
bun run typecheck
bun run test
bun run test:e2e
bun run format:check
```

Use the narrowest relevant workspace checks while developing. Run every gate
required by the affected workspace before handoff.

## API architecture and checks

Backend TypeScript schemas and types are maintained by hand in all eight services:
API, Auth, Gateway, Battlelog, Activity, Search, Catalog, and Discord bot. Effect schemas
define HTTP validation; infer their TypeScript types from those schemas. Reuse
schemas from their owning module instead of copying fields or adding endpoint
aliases. Existing OpenAPI component identifiers remain stable for client compatibility.

Routine backend generation is limited to SQL migrations and OpenAPI YAML. Drizzle migration
snapshots and other migration metadata, immutable migration archives, and compiled
`dist` output are retained. Edit Drizzle schemas manually before generating SQL;
do not use auth tooling to overwrite TypeScript source.

Manual database introspection is also available for API, Auth, Activity, and
Battlelog. Run `bun run db:pull` within the service or `bun run db:api:pull`,
`bun run db:auth:pull`, `bun run db:activity:pull`, or
`bun run db:battlelog:pull` from the repository root. Each command uses the
service's Drizzle configuration and writes introspection artifacts to its configured
`out` directory. PostgreSQL environment overrides are forwarded through Turbo,
so a database copy can be inspected independently of local defaults. Review the
resulting files before using them; introspection does not validate or apply
migrations, and the handwritten source schemas remain authoritative.
Client generation in `packages/client` consumes the exported OpenAPI documents.

In `apps/api/src`, feature modules own business operations and persistence.
`contracts/` contains shared input/output schemas used by those modules and HTTP
adapters. `http-api/` owns route declarations, authentication middleware contracts,
and handlers. Domain code must not import HTTP handlers or runtime composition.

`runtime/features/` assembles each feature's live dependencies;
`runtime/api-data-layers.ts` joins those layers for requests and background work.
`runtime/application/` owns application lifetime, `runtime/background/` owns workers
and consumers, and `runtime/infrastructure/` owns external clients. Shared timer
projections live with their feature in `timers/timer-projection.ts`.
Member refresh job processors live in `members/`; timer and reservation retention
operations live in `timers/` and `reservations/`. Background runtime code only wires
these operations to scoped workers, consumers, and schedules.

Run API checks from `apps/api`:

```bash
bun run typecheck
bun run test
bun run test:integration
bun run test:e2e
bun run lint
bun run build
```

Typecheck includes source and tests. Every workspace names tests `*.test.ts(x)`.
`test` runs all of them except `*.integration.test.ts` and `*.e2e.test.ts`;
`test:integration` selects integration suites by that suffix, so a new suite
needs no registration. Integration and HTTP E2E tests start isolated PostgreSQL and
Dragonfly containers and apply the complete migration chain; Docker must be
available. Repository integration tests exercise real database operations, while
service tests replace dependencies at their public interfaces.

## Releases

Application pull requests do not carry release metadata. Production deployments
select an immutable commit from `main` in GitHub Actions.

A pull request that changes something a player can notice adds one file to
`packages/changelog/src/entries`, named `YYYY-MM-DD-short-slug.ts`, with the
change described in Polish. Clients bundle these entries at build time, so the
"Co nowego" list of a deployed client always matches its commit. Changes
players cannot notice get no entry, and `highlight` is reserved for something
a player would not find alone.

Public SDK releases are separate from application deployments. A release pull
request updates `packages/sdk/package.json` to the intended version and records
contract changes and migration instructions in the developer portal changelog.
After merging, run **Publish SDK** from `main` with that version and the `latest`
or `next` npm tag. See [SDK publication](packages/sdk/PUBLISHING.md) for the
one-time npm setup and verification steps. Private workspace versions do not
need to change for an SDK release.

## Pull requests

- Use an English Conventional Commit title.
- Complete the pull request template.
- Link the issue, RFC, or ADR when one exists.
- List automated checks and manual scenarios.
- Describe data, security, performance, rollout, and rollback risks.
- Include screenshots or recordings for visible UI changes.
- Confirm that you can submit the contribution under the MIT License.

## Read-cache namespace rollout

API read caches for timer lists, event reads, loot lists, loot statistics, and
kill statistics use `read-cache:v1` keys. Reads capture random generations for
their Organization (and event for event reads), or their User for personal kill
statistics, before loading data. Invalidation replaces only
the corresponding generation. Previous results expire under their existing TTL;
a load that finishes after invalidation cannot repopulate the current generation.
Generation keys are retained so expiry cannot make an older generation current.
Wrapped retains its existing cache behavior.

Battlelog uses `battle-cache:v4` result keys and a random generation per User.
Analytics, character lists, and world lists share that generation. Results expire
after five minutes; generation keys remain. A missing generation is initialized
atomically with a new random value, including after Redis eviction.

For each affected service, deploy or roll back in this order:

1. Drain the running replicas before admitting traffic to the target revision.
   Old and new revisions cannot invalidate each other's cache entries.
2. Clear only the target revision's read-result keys, or wait for their TTLs to
   expire after the last replica using that namespace stops. Repeat this step
   when returning to a previously used revision: its cached results may predate
   writes accepted by the other revision.
3. Admit traffic to the target revision. Reuse its immutable service image;
   do not rebuild during rollback.

The new result prefixes are `read-cache:v1:` for API and `battle-cache:v4:` for
Battlelog. Legacy API result prefixes are `timer:list:`, `loots:list:`,
`loot-stats:`, `kill-stats:`, and `event-read:v2:`. Legacy Battlelog result prefixes are
`analytics:`, `statistics:`, `battle-characters:`, and `battle-worlds:`. Include
the configured Redis service prefix when selecting keys. Keep generation keys,
locks, and unrelated state; never flush the shared Redis database.

No HTTP schema, generated-client, or database migration is needed. Before
deployment, run `apps/api/test/read-cache-*.integration.test.ts` and Battlelog's
`bun run test:integration` to verify scope isolation, concurrent cache misses,
and invalidation during a pending database read.
