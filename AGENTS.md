# Lootlog

Lootlog is an open-source Margonem companion that connects an in-game client,
a shared web workspace, and Discord. It turns supported gameplay events into
current, durable information for players and organized groups without requiring
them to copy timers, loot records, or coordination state by hand.

The primary daily user is an active member of an organized Margonem group. A
leader, deputy, or tactician usually makes the adoption decision, but every
member must receive useful in-game feedback rather than acting only as a data
source.

## What Lootlog must protect

### 1. Trust the signal

Accepted durable records must not disappear silently, and retries must not
create unintended duplicates. Show degraded or stale state instead of
presenting it as current truth.

### 2. Keep Margonem fast

Normal play must not feel slower with Lootlog enabled. Keep game-client work
bounded; a client performance regression is a release blocker.

### 3. Isolate Organizations

The Organization is the top-level security boundary. Apply its access policy to
base records, derived views, delivery paths, and metadata.

### 4. Complete the connected workflow

A change is incomplete when it works on one relevant surface but fails on
another. Account for the Game client, Web app, Discord bot, public surfaces,
installation methods, deployed contracts, and generated clients as applicable.

Resolve architectural trade-offs in this order:

1. Do not interfere with Margonem or lose accepted durable data.
2. Preserve Game client performance.
3. Preserve security and Organization isolation.
4. Preserve real-time reliability.
5. Control infrastructure cost.
6. Preserve development speed and maintainability.
7. Preserve abstract future flexibility.

## Project principles

Prefer ambitious outcomes and simple systems. Understand the real constraint,
then implement the smallest complete model that makes correct behavior
unsurprising. Remove accidental complexity instead of preserving it, and avoid
machinery justified only by a possible future need.

Measure before adding performance work. Fix a defect at the shared root cause
after tracing every caller and affected boundary. Treat current code and
verification as evidence; roadmap documents and target architecture are not
proof that a feature already exists.

## Operating defaults

These defaults define the work contract for every agent:

- Infer the user's intent and authorized scope from their request and the prior
  conversation. Treat requests such as “help me,” “can you,” and “I want to” as
  instructions to do the work, not invitations to describe how it could be done.
- Persist until the authorized outcome is complete. Do not stop at a plan,
  partial fix, or capability statement when the requested work can be completed.
- Leave the code you work in better than you found it. When the task leads you
  to an anti-pattern, duplicated logic, dead code, or another weak spot, fix it
  in the same change rather than working around it, verify the fix like the
  rest of the work, and list each such fix in the delivery notes. A fix that
  touches a compatibility contract follows the migration rules below.
- Inspect the repository before asking questions. Ask only when missing input
  would materially change the result, new authority is required, or the next
  action would be destructive or irreversible.
- Complete reversible preparation before requesting approval for a consequential
  final action. Present a concrete, reviewable result rather than a hypothetical
  proposal.
- Explicit user instructions override repository defaults and skill guidelines.
  System and platform policy, authorization boundaries, and the user's ownership
  of data remain controlling. If the user explicitly changes a product,
  security, or compatibility contract, include its migration, documentation,
  and verification consequences in the work.
- Delegate independent, bounded work when parallel execution will materially
  improve speed or quality. The primary agent owns integration, conflict
  resolution, and final verification.
- Lead with the outcome. Use plain, direct language and concise paragraphs. Use
  lists only for parallel, sequential, or comparative information.
- If a skill causes the work to pause, remain unfinished, or change direction,
  name the exact `SKILL.md`, identify the controlling instruction, and explain
  briefly how it applies.

## Working in this repository

This file applies to every workspace. Apply repository material in this order
after the operating defaults above:

1. this file;
2. repository skills in `.agents/skills`;
3. generic or external skills;
4. lint, tests, and CI as mechanical enforcement.

Preserve unrelated user changes in the working tree. Assume the application is
already running; do not start it. Keep temporary plans, research, and agent
scratch files outside tracked repository paths.

Before changing code in an area, read its decision records:
`docs/adr/README.md` maps areas to records.

<!-- CODEGRAPH_START -->

### CodeGraph

This repository is indexed by CodeGraph through `.codegraph/`. Use it before
grep, find, or broad source reads when locating code or tracing behavior:

- MCP: use `codegraph_explore` for symbols, source, and call paths, or
  `codegraph_node` for one symbol or file.
- Shell: use `codegraph explore "<question>"` or
  `codegraph node <symbol-or-file>`.

<!-- CODEGRAPH_END -->

## Reference repositories

`repos/` holds read-only source checkouts of external dependencies. It is not
tracked: run `bun run repos:fetch` to download them at the versions pinned in
the workspace catalog, and run it again after a dependency upgrade.

When work depends on a library available under `repos/`, inspect that
repository before using web search or guessing from documentation. Use its
implementation, tests, and module structure as reference material.

- Never edit files under `repos/`; the next fetch replaces them.
- Keep application imports pointed at installed package dependencies; never
  import or ship code from `repos/`.
- Keep `repos/` out of linting, formatting, type checking, and tests; it is
  reference material only.
- Before writing Effect code, read `repos/effect/LLMS.md`, then inspect
  `repos/effect/` for the relevant idiomatic patterns.

## How it works

The main flow is:

```text
Margonem runtime
  -> Game client observers and processors
  -> HTTP APIs and the realtime v1 WebSocket gateway
  -> PostgreSQL / TimescaleDB / R2
  -> RabbitMQ domain and delivery events
  -> gateway, activity, search, Discord, and Web consumers
```

The main code areas are:

- `apps/game-client` and `apps/web` provide the primary product surfaces.
  `apps/landing`, `apps/docs`, `apps/wiki`, and `apps/status` provide public
  surfaces.
  `apps/developer` provides API key management, integration guides, and API
  reference for developers.
- `apps/admin` is the operator panel for platform roles, bans, and sessions.
  It has no public route: a Cloudflare tunnel behind Cloudflare Access is its
  only entry, it opens only to a User listed in `ADMIN_ACCOUNT_IDS`, and it
  reaches Users only through the auth service's admin API.
- `apps/api`, `apps/auth`, `apps/gateway`, `apps/battlelog`, `apps/activity`,
  `apps/search`, `apps/catalog`, and `apps/discord-bot` own independently
  deployed backend responsibilities.
- `apps/traffic-splitter` owns shared edge routing for `dev.lootlog.pl` and
  `lootlog.pl`.
- `packages/` contains generated clients, browser-safe contracts and domain
  logic, protocols, UI, configuration, and tools. Defining a shared type does
  not make a package the owner of its data.
- `repos/` contains fetched reference repositories for external dependencies.

## Domain language and boundaries

Use these terms consistently:

- **Organization** is the top-level Lootlog group, anchored to exactly one
  Discord server and representing one player faction.
- **Discord guild** is the Discord entity that anchors an Organization. In
  code, `Guild` means this concept.
- **Margonem clan** is an in-game clan. One Organization may include several
  clans and players without a clan; never use `Guild` for a Margonem clan.
- **User** is a person with a Lootlog account, **Member** is a User whose current
  Discord membership places them in an Organization, and **Player** is a
  Margonem character.

Preserve these boundaries:

- Scope queries, aggregates, cache and idempotency keys, jobs, events, socket
  rooms, search projections, comments, history, notifications, exports, and
  telemetry to the Organization where applicable.
- A mutation on an existing resource requires both source visibility and the
  relevant Capability. Derived views must not reveal metadata hidden by the
  source policy.
- Each data domain has one writer. Exchange authenticated, versioned APIs or
  facts between services instead of reading or mutating another service's
  database.
- Keep redelivered consumers idempotent. Treat caches and search indexes as
  rebuildable projections.
- Discord is the only supported sign-in provider. New domain contracts refer to
  the internal User identifier instead of spreading `discordId`.
- Keep secrets, credentials, private reports, and private product evidence out
  of code, logs, events, commits, and public output.

Preserve these compatibility contracts unless the change includes an explicit
migration or coordinated rollout:

- Margonem runtime behavior and object, callback, `this`, exception, return
  value, and request-count semantics;
- deployed HTTP, RabbitMQ, and WebSocket contracts;
- persisted data and migrations;
- userscript settings and stored preferences;
- public battle links.

Internal TypeScript interfaces, UI components, and explicitly experimental
features do not receive backward compatibility by default.

## Check every affected boundary

Before calling a change complete, account for every applicable item:

- **Entry points and surfaces:** Game client, Web app, responsive mobile Web,
  Discord bot, public surfaces, and every affected Game client installation
  method.
- **Contracts:** HTTP schemas, RabbitMQ facts, WebSocket events, generated
  clients, persistence, and rollout order.
- **Access:** lists, details, aggregates, search, history, comments, socket
  delivery, notifications, and metadata use the same source policy.
- **Reverse states:** when a state can be entered, provide the applicable way to
  inspect and leave it.
- **Documentation:** when shipped behavior changes, update the existing user
  guide in `apps/docs` or integration guide in `apps/developer`. Do not create
  new documentation files, READMEs, or ADRs unless the user asks.
- **Changelog:** when a change gives players something they would notice and
  care about, add an entry to "Co nowego" in the same change: one file in
  `packages/changelog/src/entries/` named `<date>-<slug>.ts`, dated the day
  the change lands, with every surface where players meet it. Write the title
  and summary in Polish, in the player's terms: what they can now do or what
  works differently, never how it was built. A new feature or a visible
  improvement qualifies; refactors, performance work players cannot feel,
  tooling, tests, developer-only changes, and minor bug fixes do not. Record a
  fix only when players hit the bug and will want to know it is gone. Set `docs`
  to its `apps/docs` page when the change has one. A changelog entry is product
  content, not release metadata.

## Implementation rules

- React Compiler owns memoization. Add `memo`, `useMemo`, or `useCallback` only
  for a measured integration constraint, measured with
  `bun run render-metrics` (ADR 0011). Every React source compiles without a
  bailout (`scripts/react-compiler-coverage.test.ts`); restructure the code
  that bails out.
- Derive values during render and act in handlers. A React effect stays only
  when it keeps something outside React in step while mounted, and says what
  in its suppression:
  `// oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- <what it syncs>`.
  Every lint, `@ts-*`, and `@effect-diagnostics` suppression carries its
  reason the same way (`lootlog/require-suppression-reason`).
- Keep one React component per file. Put all user-facing static text behind
  i18n; Polish is the supported player-facing product language. The developer
  portal and integration documentation use English.
- Name URL path segments and query parameters in English on every surface;
  Polish appears in a URL only inside a slug built from content, such as an
  item or NPC name. Renaming a shipped key keeps reading the old one, so
  shared links still open (`LEGACY_EQUIPMENT_SET_PARAM`).
- Treat `apps/web` as client-rendered and meet WCAG 2.2 AA, including keyboard
  use, visible focus, reduced motion, semantic names, and responsive core
  workflows.
- Switching accounts in Margonem reloads the game page and reconnects the
  Game client. When reviewing session changes, require a reachable path that
  preserves the same page before assuming in-memory work survives a switch.
- Keep Margonem globals behind the approved bridge and adapters. Isolate
  observers so one failure cannot affect the game or another observer.
- In `apps/game-client`, the Lootlog stylesheet is matched against every
  element the game inserts, so keep selectors cheap for the game's own style
  recalcs. Do not add Tailwind `has-*`, `group-has-*`, or `selection:`
  variants, `:has()` with state pseudo-classes, or new rules whose subject is a
  universal `*`. Universal rules belong only in the preflight in `index.css`,
  with each ancestor as a single id or class, never a multi-argument `:is()`
  or `:where()`. Restart the dev server after removing utility classes:
  Tailwind keeps stale candidates in dev mode.
- Put per-package work in package scripts that the root runs through
  `turbo run`. Root scripts for repository-wide tooling, such as
  `check:changed`, `lint:ratchet`, `render-metrics`, `knip`, and
  `repos:fetch`, run directly and are not turbo tasks.
- Add a deployable service only when its scaling, failure, data, security, or
  release boundary justifies independent deployment.
- Cache only when measurements show that repeated work is expensive and reuse
  outweighs the cost of storage, invalidation and stale results. Fix inefficient
  queries, excessive payloads and redundant work first. Define the access scope,
  freshness bound and invalidation strategy before adding a cache.
- In every backend service, use Drizzle's query builder for database queries,
  including correlated subqueries, CTEs, joins,
  filters, grouping, ordering, and pagination. Use tagged `sql` only for
  expressions or syntax the builder does not support; keep values parameterized
  and reference schema columns instead of spelling identifiers in SQL strings.
  Use a full raw SQL query only for a demonstrated builder limitation, and
  explain that limitation alongside the query. Verify generated SQL and relevant
  PostgreSQL behavior when query structure or performance matters.
- Write no prose comments; `lootlog-comments/no-comments` enforces it. Name
  the concept in code, record a non-obvious decision in its `docs/adr`
  record, and file an issue instead of excusing a hack.
- A lint rule configured with a `baseline` file is a ratchet: its per-file
  budgets only shrink. Run `bun run lint:ratchet --update` after removing
  findings. `bun run duplication:ratchet` does the same for code repeated
  between frontend files (`scripts/duplication-baseline.json`).
- Import from the module that owns a symbol. Do not create source files that
  only re-export symbols.
- When importing node built-in modules, first, look for Bun built-ins and only then Node built-ins.
- Split a file that the staged size check rejects only along a real seam.
  When the file holds one cohesive concept, such as one translation
  namespace, the stylesheet of one surface, or one data table, keep it whole:
  add its path to `.gitattributes` with `size-limit-exempt` and a comment
  that says why.

### Keep UI and UX consistent

One interface pattern has one implementation, one look, and one behavior across
a surface. A player who learned a filter bar, table, or card on one page must
find it unchanged on the next.

- Before building or restyling a page, find the shipped page that solves the
  same problem and match it: components, control sizes, spacing, copy tone,
  empty and loading states, mobile behavior, and interactions. In `apps/web`
  the activity log is the reference for filter bars, tables, and their empty
  states: an edge-to-edge `FilterBar` pinned in the page scroller, the table
  edge to edge under it with its header pinned to the bar (`ResultsSurface`),
  and tiles instead of rows wherever the table would not fit
  (`RESULTS_TABLE_MEDIA_QUERY`), so it never scrolls sideways. The battle panel is the reference for
  navigation tabs and KPI tiles.
- Reuse the shared component. When a second feature needs a feature-local
  component, move it to `components/common` or `packages/ui` and migrate its
  callers; a restyled copy is a defect.
- The defaults of `@lootlog/ui` primitives are the design. Change a primitive's
  look through its variants and props, and only to match an existing pattern; a
  utility class can silently lose to the primitive's own selector.
- A card that navigates from its header uses `ChevronLink`.
- Outside `apps/game-client`, a custom control draws keyboard focus with the
  `focus-ring` utility (`focus-ring-inset` for rows and tiles that touch an
  edge), and state takes its colour from the `signal-ready`, `signal-timer`,
  `signal-alert`, and `destructive` tokens, never a raw palette class.
- Never add a coloured accent border or stripe on the left edge of a row,
  card, tile, alert, or list item (`border-l-*` accents, absolutely
  positioned bars). Show colour, state, or rarity with a fill, text, or icon
  colour instead. A neutral 1px rule between panels is a separator, not an
  accent.
- When a pattern changes, migrate every page in the affected family in the same
  change.
- Verify against the reference by measurement: compare computed size, color,
  borders, and alignment in the browser at desktop and mobile widths. A
  difference of a few pixels is a defect.

### Prevent duplicated logic

- Before adding or copying logic, search by behavior as well as symbol name
  across the relevant apps and packages. Reuse the existing owner, standard
  library, or installed dependency before writing another implementation.
- Use built-in JavaScript and TypeScript features, such as `Object.groupBy`,
  `Array.prototype.toSorted`, or `structuredClone`, when the workspace's
  TypeScript `lib` and target runtime provide them. Use `es-toolkit` only for
  behavior the language does not provide, instead of writing custom collection
  or utility helpers. Preserve ordering, mutation, and edge-case semantics.
- When equivalent logic has multiple callers, keep one implementation in the
  narrowest suitable owning module. Migrate every equivalent occurrence in
  the affected family, including inline copies and differently named helpers;
  extracting a helper while leaving its copies behind is incomplete.
- Compare input acceptance, defaults, side effects, errors, and boundary
  contracts before consolidating. Keep meaningful differences explicit;
  similar syntax alone does not justify a configurable abstraction.
- Before finishing, search the affected family again. Remove remaining
  equivalent copies and explain any intentionally retained variants in the
  delivery notes. Passing tests alone does not prove deduplication is complete.

## Verification

- Start with the smallest proof that exercises the changed behavior. Run lint,
  typecheck, and tests for every affected workspace; broaden or repeat checks
  only when cross-workspace contracts, risk, failures, or unresolved concerns
  justify it.
- After changing backend HTTP contracts (including response statuses), run
  `bun run client:generate` from the repository root, review and commit all
  affected OpenAPI specifications and generated clients, and update callers
  and contract checks for the intended behavior. Run `bun run client:check`
  before pushing; successful generation alone is not verification.
- Before committing, run `bun run check:changed` (the pre-commit hook runs it
  too). It runs CI's fast checks for the branch's changes, uncommitted files
  included: format, lint, typecheck and React Doctor of the packages CI plans,
  the tests beside changed files, knip, the lint ratchet, and `client:check` when CI
  would run it, then lists what remains for CI. Knip reports exports, files,
  and dependencies that a simplification or a deleted caller leaves behind;
  remove the leftover or drop its `export`.
- After a change visible in `apps/web`, run the `verify-web` skill and report
  its evidence.
- Gate every new or changed test with the `test-audit` skill; its Test policy
  is this repository's rule for what to test and how.

## Delivery

- When the user asked for a change and it is complete, commit it, push its
  branch, and open a pull request without asking again. First run
  `bun run check:changed` and the full `test` and `test:e2e` scripts of every
  affected workspace that has them; if any of them fails, report it instead of
  opening the pull request. Turn on Auto-fix when the client offers it.
- Do not open a pull request for a question, an investigation, a prototype, or
  a change the user asked to keep local or review first.
- Merging, releasing, running production migrations, and any other write to
  production need the user's explicit request each time.
- Follow `commitlint.config.js`, preserve hooks, and never use `--no-verify`.
  Commit messages and pull request titles describe the change alone, without
  naming the agent or tool that produced it.
- Write code, API contracts, architecture documents, ADRs, agent instructions,
  pull request titles, and pull request descriptions in English. Write product
  and player-facing user documentation in Polish. Developer portal copy and
  integration documentation use English.
- Do not publish testimonials or unaudited product claims.
- Application pull requests carry no release metadata. Public SDK release pull
  requests update its package version and developer contract changelog; npm
  publication uses the separate Publish SDK workflow. Production promotions and
  rollbacks reuse immutable image references and Cloudflare deployments; never
  rebuild a revision during rollback.
