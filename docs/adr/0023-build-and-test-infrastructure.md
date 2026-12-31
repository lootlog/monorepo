# 0023. Build, tooling and test infrastructure

Status: accepted

## Context

Some modules are loaded by tools with restricted environments: Vite configs
under Node, deployment planning before dependencies are installed, JSON Schema
export, Tailwind's class scanner, Orval, and browser extension stores. Browsers
and extension runtimes reject or reinterpret output that the bundler considers
valid, and CI runner capacity is limited.

API integration tests run against disposable PostgreSQL (PGlite or containers)
and Dragonfly. Bun loads `.env` automatically, so tests need explicit guards to
never touch a developer's real databases.

## Decisions

### Restricted tool environments

- **`PUBLIC_SITE_ORIGINS`** (`packages/domain/src/public-sites.ts`): the module imports nothing, because Vite configs load it directly under Node.
- **`isObject`** (`scripts/deployment-input.ts`): deployment input parsing uses only built-in type guards, because deployment planning runs before dependencies are installed.
- **`CustomThemePreferenceSchema`** (`packages/schema/src/custom-theme.ts`): the pattern uses only the `u` flag, because JSON Schema exports drop patterns with other flags.
- **`INLINE_CLASS_NAMES`** (`packages/ui/src/components/portal-header.tsx`): each breakpoint's classes are spelled in full, because Tailwind detects only whole class names.

### Generated clients and contracts

- **`generate-openapi.ts`** (`apps/battlelog/src/openapi/generate-openapi.ts`): operations within each path item are sorted by HTTP method before serialization, because Effect stores endpoints in hash-based collections and operations sharing a path could swap order between processes, making generated clients look stale.
- **`mutatorsPath`** (`packages/client/scripts/generation.ts`): the client mutators stay plain function declarations in one file, because Orval reads each mutator's signature and the public SDK generates against the same file.
- **`fixRequestOptionsType`** (`packages/client/scripts/generation.ts`): generated operations are rewritten to type `options` with the mutator's own options type, because Orval types them as `RequestInit` while the mutators also accept a per-request client override.

### Game client and extension builds

- **`BROWSER_TARGETS`** (`apps/game-client/vite.shared.ts`): the userscript supports Chrome and Edge 109, the last versions on Windows 7 and 8.1, because players on those systems cannot update their browser. The extension still requires Chrome 116 and Firefox 140.
- **`build.target`** (`apps/game-client/vite.shared.ts`): the JS build targets `BROWSER_TARGETS`, so ES2022 syntax ships without helpers.
- **`build.cssTarget`** (`apps/game-client/vite.shared.ts`): the CSS target is `BROWSER_TARGETS`, so the Lightning CSS minifier lowers `oklch()`, `lab()` and `color-mix()` to colors Chrome 109 can parse. Lightning CSS otherwise lowers `:is()` to `:-webkit-any()`, whose specificity lets the preflight reset beat Tailwind utilities in production builds only.
- **Inline theme colors** (`apps/game-client/src/index.css`): Tailwind's palette and the Lootlog theme colors are `inline`, and the shadcn variables read them through `--theme()`. Utilities with an opacity modifier then mix static colors that Lightning CSS resolves at build time, instead of `color-mix()` over a CSS variable, which Chrome 109 drops.
- **`polyfills.ts`** (`apps/game-client/src/polyfills.ts`): the runtime APIs newer than Chrome 109 that the bundle uses are defined only where the browser lacks them, before any other module runs. The game client `lib` stops at ES2022 plus the polyfilled library files, so using another newer built-in fails the typecheck instead of crashing an older browser.
- **`escapeUnicodeNoncharacters`** (`apps/game-client/wxt.config.ts`): Unicode noncharacters in strings, templates, regexes and comments are escaped after minification, because Chrome refuses content scripts containing one (a bundled dependency can ship one, as Lexical did with U+FFFF) and terser writes escapes back as literals. Escaping only these avoids making terser escape all non-ASCII.
- **`checkBuild`** (`apps/game-client/extension/check-build.ts`): the build check rejects Unicode noncharacters in bundled sources, because Chromium's `IsStringUTF8` rejects them in extension scripts even though `TextDecoder` accepts them.
- **Extension CSP** (`apps/game-client/wxt.config.ts`): non-production builds override the MV3 extension-pages `content_security_policy`, because Firefox's default policy upgrades local `ws://` to an unavailable `wss://`.
- **Early capture** (`apps/game-client/src/scripts/embed-early-capture.mjs`): both userscripts bundle a small observer that can see the game's own objects while the full client downloads. They insert a temporary inline script as soon as the document has a root. A page policy can block that script without preventing ordinary client startup. A failed download signals the observer to stop. WXT packages the same observer as a separate MAIN world script at `document_start`. The build check keeps the full extension client in MAIN at `document_end`.
- **Userscript loader** (`apps/game-client/src/templates/entrypoint.js`) preloads the client at low priority from document start to overlap the download with game startup. The full client waits for the document so it can mount into the body and find game scripts without blocking the parser. The Tampermonkey header version belongs to the installed loader and changes when that script needs an update. Both update URLs point to its own deployment beside the bundle. This is independent of the application build identifier.
- **Bridge content script** (`apps/game-client/extension/entrypoints/bridge.content.ts`): the transferred `MessagePort` is accepted only after checking the window source and origin, so pages cannot reach extension capabilities through forged messages.

### Repository tooling

- **`generatedSourcePattern`** (`lint-staged.config.mjs`): lint-staged filters generated API client sources itself, because oxlint still lints files passed by path even when `.oxlintrc.json` ignores them.
- **lint-staged globs** (`lint-staged.config.mjs`): one glob per file type runs format then lint in sequence, because lint-staged runs different globs concurrently and lint must see the formatted file.
- **`CHANGELOG`** (`packages/changelog/src/entries.ts`): entries are one file each, named by id and bundled through a Vite glob, so a client shows exactly the changes of its commit and parallel pull requests do not conflict.
- **`fetch-reference-repositories.ts`** (`scripts/fetch-reference-repositories.ts`): each clone's `.git` is deleted, because a nested repository would hide `repos/` sources from editor and agent search.

- **Lint ratchet** (`scripts/lint-ratchet.ts`, `tools/oxlint/lootlog/budget.ts`): a rule configured with a `baseline` file reports a file only once its findings exceed the file's budget, and `bun run lint:ratchet` fails when a budget grows or when it can shrink, so existing findings never spread and reductions are locked in. The ratchet reads its rules from `.oxlintrc.json` and `.oxlintrc.react.json`, and a finding suppressed with a reason does not count.
- **React Doctor in CI** (`checkTasks` in `scripts/deployment-targets.mjs`): the workspace check shards run each affected frontend's `doctor` script beside lint and typecheck. React Doctor fails on error-level diagnostics only, so warnings and the score stay advisory. Turbo caches a passing scan, because an unchanged frontend with unchanged dependencies reports the same errors.
- **Duplication ratchet** (`scripts/duplication-ratchet.ts`): it counts, per frontend source file, the 12-line windows that also occur in another frontend file, ignoring whitespace, imports, and the game client's `ll:` Tailwind prefix, and holds each file to its budget in `scripts/duplication-baseline.json` the way the lint ratchet does. Translations, generated code, tests, and the wiki skill trees are data and stay out of the count.
- **`lootlog` oxlint plugin** (`tools/oxlint/lootlog`): its rules are ported from T3 Code's `oxlint-plugin-t3code` (MIT). Its `RuleTester` tests run under `node --test`, because `RuleTester` needs Node's raw AST transfer, which Bun lacks. A suppression reason goes after `--` in the directive, because a reason comment on the line above would be a prose comment. Fake-timer files (`useFakeTimers`, `setSystemTime`) are exempt from the wall-clock rule and from timer-based waits, because their clocks are driven by the test.
- **`--deny-warnings`** (every workspace `lint` script, `lint-staged.config.mjs`): oxlint fails on warnings, so a `warn` rule blocks a commit and CI like an `error` rule and warnings cannot pile up unnoticed.
- **`check:changed`** (`scripts/check-changed.ts`): it derives affected packages from `turbo query affected` and `createDeploymentPlan`, the same plan CI's `plan` job uses, so a local pass predicts CI's fast checks; integration and e2e suites stay in CI.

### CI and deployment targets

- **Repository checks** (`.github/workflows/ci.yml`) start alongside the affected-package plan on pull requests. They only need the checked-out tree. The final gate waits for both jobs.
- **Docker concurrency** (`docker-parallelism` in `.github/workflows/ci.yml`) leaves room for longer checks. With five images, a Game client shard waited 47 seconds after planning and API integration waited 52 seconds on the next run. On pull requests the plan reserves one of the organization's 20 slots for repository checks, then subtracts workspace jobs, integration jobs and the generated client check when applicable. Image builds use the remaining slots, with a floor of half the image count rounded up so even a full rebuild can run in two batches. The limit affects scheduling only. Every planned image still has its own job.
- **Checks on `main`** (`plan` and `ci-success` in `.github/workflows/ci.yml`): a passing pull request records the Git tree of its merge commit as an artifact, and a push to `main` with that tree runs no workspace checks, because the same files already passed. A push with any other tree, or one whose artifact cannot be read, runs every check. A forged artifact gains nothing: merging already requires `CI Success` on the pull request, and development deployments never wait for this workflow.
- **`packagesWithScript`** (`scripts/deployment-targets.mjs`): test suites and producers are derived from package scripts, so a new suite or producer is never skipped for lack of a manual listing.
- **`isolatedWorkspaceTestShards`** (`scripts/deployment-targets.mjs`): `@lootlog/api`, `@lootlog/game-client` and `@lootlog/web` each get a runner for lint, typecheck, end-to-end tests and build, and separate runners for their unit tests, because each suite saturates a runner on its own. The API's Bun suite and the Game client's Vitest suite each split across two runners. Turbo passes `--shard` only to the `test` task, leaving dependency builds intact. Other packages share one runner. `@lootlog/wiki` gets one runner for all its tasks (`singleRunnerPackages`), because its fight and build simulations made the shared runner the slowest job; a second runner would only lengthen the queue under the 20-job limit.
- **API unit tests** (`apps/api/package.json`): `bun test` runs files in `--parallel` workers with `--no-isolate`, the same shared global per process that a serial run has, so parallelism changes timing but not what a file can observe.
- **Vitest pool** (`apps/web/vite.config.ts`, `apps/game-client/vitest.config.ts`): both suites run in `vmForks`, which gives every file its own global scope inside a reused process. Starting a process per file took more than half of the run, while `isolate: false` would share one `window` and leak game globals and listeners between files. `vmThreads` is ruled out because tests change `process.env.TZ`, which threads ignore. `vmMemoryLimit` replaces a worker before its closed scopes fill the runner. Values that Node or native modules create belong to another realm, so test support checks them without `instanceof`. Benchmarks and render metrics stay in `forks`, because code in a VM scope runs at a different speed.
- **Integration tests** (`.github/workflows/ci.yml`): suites that share a runner run one after another, because two testcontainers stacks compete for it until 5s test timeouts expire. `integrationShardPackages` (`scripts/deployment-targets.mjs`) groups the short suites, because every runner costs about 25 seconds of setup and the organization runs at most 20 jobs at once; a package missing from it gets its own runner.
- **Personal feed benchmark** (`bun run --cwd apps/api perf:user-feed`) measures a restricted read over 270,000 kills and 30,000 loot records in its own database. The regular integration suite exercises the group limit and visibility with 21 eligible pairs and two hidden pairs, keeping the large data set out of later statistics tests.
- **Gateway integration tests** (`apps/gateway/package.json`) run in two Bun workers so independent expiry waits overlap. Each file keeps its own Dragonfly container to isolate keys, subscriptions and expiry state.
- **Integration test assertions** (`*.integration.test.ts`): a resolved value is asserted with `expect(await promise)`, never `await expect(promise).resolves`. Bun's `.resolves` runs the event loop synchronously inside the callback that settles the test; when one packet carries two Redis replies, the nested loop hands the second command's caller the reply of a later command.
- **Installed dependencies cache** (`.github/actions/setup-bun`): CI restores the whole installed tree for an exact lockfile match, which skips the link step. Bun never removes packages a newer lockfile dropped, so the tree has no fallback key; a miss restores the package cache instead. Only `main` saves either cache, from a clean install, because Actions storage is shared and pull request entries serve only their own branch.
- **Turbo cache in workspace checks** (`.github/workflows/ci.yml`): `main` starts from the previous push's cache, so it repeats only the tasks whose inputs changed. `TURBO_CACHE_MAX_AGE` repeats every task at least once in three days, so a result that depends on something outside its inputs cannot stay green, and `TURBO_CACHE_MAX_SIZE` keeps each entry small in the shared 10 GB Actions storage.
- **Development deployments** (`.github/workflows/dev-deploy.yml`): Cloudflare deployments run without a Turbo cache, because a deployed target is always affected and its cache entry only grew with each commit.

### Container images

- **Buildx builder** (`docker/setup-buildx-action` in every workflow): `cleanup: false` leaves the builder to the runner's teardown, because deleting its state takes up to a minute and a hosted runner is discarded after the job.
- **`prune-production-dependencies.sh`** (`docker/`): the production install keeps only the packages its service and migration entry points reach, because workspace manifests and optional peers pull in packages a service never loads. Bundling both entry points into a throwaway directory keeps migration-only dependencies such as pg-types and fails the image build when a static import does not resolve. The bundle ignores dead-code annotations, because a module that tree shaking drops is still imported by the unbundled runtime. Packages with native binaries stay, because their loaders require them through computed paths. Inside the packages that stay, TypeScript sources, declarations, source maps and documentation go, because the runtime loads only compiled JavaScript.
- **Runtime layer order** (`docker/*.Dockerfile`): dependencies are copied before application code and before the commit argument, so a commit that changes only code reuses the dependency layer in the registry and on nodes. The package upgrade follows the commit argument and so never comes from cache.

### API test infrastructure

- **`bun.infrastructure-guard.ts`** (`apps/api/test/bun.infrastructure-guard.ts`): `apps/api/bunfig.toml` preloads it first, and it points every infrastructure address at an unresolvable host, because Bun loads `.env` into every `bun test` run and a suite without the e2e preload would truncate and flush the developer's real Postgres and Redis.
- **`createDatabaseBoundary`** (`apps/api/test/database-fixtures.ts`): the PGlite database is created with `pg_trgm`, because loot search migrations install it and PGlite offers only the extensions the client was created with.
- **`createDatabaseBoundary`** (`apps/api/test/database-fixtures.ts`): PGlite parses `timestamp` values as UTC with Drizzle's `textToDateWithTz`, because it otherwise reads them in the process time zone, while API `timestamp` columns hold UTC. Drizzle's codecs keep enum arrays as PGlite returns them after `refreshArrayTypes`, as in production.
- **`migratedPgliteLayer`** (`packages/database/src/migrated-pglite.ts`): API and battlelog tests start PGlite from an image file with every migration applied, because creating and migrating a database per file took most of the battlelog suite. Both `test` scripts build the image before the tests start, because a build inside a `beforeAll` hook exceeds the hook timeout on a loaded CI runner. The file name hashes the migrations, the PGlite version and the builder, so a stale image is never read. Migrations run through PGlite `exec` (the simple protocol), because the baseline migration contains multiple statements without Drizzle breakpoints.
- **`createDatabaseBoundary`** (`apps/api/test/database-fixtures.ts`): boundaries share only an immutable, private migrated image; live databases, transactions and disposal stay independent per boundary, even when acquired concurrently.

## Consequences

- Modules loaded by Node configs, pre-install scripts or schema exporters must keep their dependency and syntax restrictions; adding an import can break a tool that never runs the application.
- Game client and extension output must pass browser and store checks that bundlers do not enforce; the build checks are the guard.
- Generated OpenAPI documents and clients must be deterministic across processes.
- New tests rely on the infrastructure guard and disposable boundaries, never on local `.env` services.
- Adding a heavy test suite may need its own CI runners in `isolatedWorkspaceTestShards`.
- A runtime dependency that the entry point loads only through a computed specifier, or that reads its own TypeScript, declaration or map files, needs an exception in `prune-production-dependencies.sh`.
