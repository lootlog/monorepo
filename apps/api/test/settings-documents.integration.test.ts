import { afterAll, beforeAll, expect, it } from "bun:test";
import { Client } from "pg";
import { Effect, Layer, ManagedRuntime } from "effect";
import { ApiDatabase, ApiDatabaseLive } from "#src/database/drizzle/database";
import {
  guildTable,
  memberTable,
} from "#src/database/drizzle/organization.schema";
import { SettingsDocumentsRepository } from "#src/settings-documents/settings-documents.repository";
import { makeSettingsDocuments } from "#src/settings-documents/settings-documents.service";
import { requireIsolatedTestDatabase } from "./isolated-test-database.js";
import { waitForLockWaiters } from "./lock-waiter-fixtures.js";
import {
  createGuildFixture,
  createMemberFixture,
} from "./organization-fixtures.js";

const client = new Client({ connectionString: requireIsolatedTestDatabase() });

const runtime = ManagedRuntime.make(
  SettingsDocumentsRepository.layerDatabase.pipe(
    Layer.provideMerge(ApiDatabaseLive),
  ),
);

beforeAll(async () => {
  await client.connect();
  await client.query(`CREATE FUNCTION pause_settings_write() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF current_setting('transaction_isolation') <> 'serializable' THEN
        RAISE EXCEPTION 'settings writes must be serializable';
      END IF;
      PERFORM pg_advisory_xact_lock(783219);
      RETURN NEW;
    END $$`);
  await client.query(`CREATE TRIGGER pause_settings_write BEFORE INSERT OR UPDATE ON "UserSettingDocument"
    FOR EACH ROW EXECUTE FUNCTION pause_settings_write()`);
});

afterAll(async () => {
  await client.query(
    'DROP TRIGGER IF EXISTS pause_settings_write ON "UserSettingDocument"',
  );
  await client.query("DROP FUNCTION IF EXISTS pause_settings_write()");
  await client.end();
  await runtime.dispose();
});

const releaseAfterBlockedWrites = async (count: number) => {
  try {
    await waitForLockWaiters(client, "UserSettingDocument", count);
  } finally {
    await client.query("SELECT pg_advisory_unlock(783219)");
  }
};

const makeServices = async () => {
  const documents = makeSettingsDocuments(
    await runtime.runPromise(SettingsDocumentsRepository),
  );

  return {
    documents,
  };
};

it.each([false, true])(
  "preserves both concurrent patches when the settings document exists: %s",
  async (existing) => {
    const repository = await runtime.runPromise(SettingsDocumentsRepository);
    const userId = crypto.randomUUID();
    const scope = { type: "USER", id: userId } as const;

    if (existing) {
      await runtime.runPromise(
        repository.applyOperations(userId, [
          {
            domain: "general",
            scope,
            set: { activityFeed: { excludedGuildIds: ["original"] } },
            unset: [],
          },
        ]),
      );
    }

    await client.query("SELECT pg_advisory_lock(783219)");

    const patches = [
      runtime.runPromise(
        repository.applyOperations(userId, [
          {
            domain: "general",
            scope,
            set: { allowWorldSelection: true },
            unset: [],
          },
        ]),
      ),
      runtime.runPromise(
        repository.applyOperations(userId, [
          {
            domain: "general",
            scope,
            set: { activityFeed: { excludedGuildIds: ["first", "second"] } },
            unset: [],
          },
        ]),
      ),
    ];

    await releaseAfterBlockedWrites(2);

    await Promise.all(patches);

    const documents = await runtime.runPromise(
      repository.findDocuments(userId, ["general"], [scope]),
    );

    expect(documents).toHaveLength(1);
    expect(documents[0]?.overrides).toEqual({
      allowWorldSelection: true,
      activityFeed: { excludedGuildIds: ["first", "second"] },
    });
  },
);

it("applies a batch mixing stored, outdated, emptied, repeated and new documents", async () => {
  const repository = await runtime.runPromise(SettingsDocumentsRepository);
  const userId = crypto.randomUUID();
  const scope = { type: "USER", id: userId } as const;

  await client.query("BEGIN ISOLATION LEVEL SERIALIZABLE");
  await client.query(
    `INSERT INTO "UserSettingDocument" ("userId", "domain", "scopeType", "scopeId", "overrides", "schemaVersion", "updatedAt")
      VALUES ($1, 'general', 'USER', $1, '{"allowWorldSelection":false}', 1, now()),
        ($1, 'appearance', 'USER', $1, '{"colorMode":"legacy","theme":"dark"}', 2, now()),
        ($1, 'sounds', 'USER', $1, '{"pingsVolume":0.5}', 1, now())`,
    [userId],
  );
  await client.query("COMMIT");

  await runtime.runPromise(
    repository.applyOperations(userId, [
      {
        domain: "appearance",
        scope,
        set: { chat: { fontScalePercent: 110 } },
        unset: [],
      },
      {
        domain: "general",
        scope,
        set: { allowWorldSelection: true },
        unset: [],
      },
      {
        domain: "general",
        scope,
        set: { activityFeed: { paused: true } },
        unset: [],
      },
      { domain: "sounds", scope, set: {}, unset: ["pingsVolume"] },
      {
        domain: "timers",
        scope,
        set: { timerFiltersEnabled: false },
        unset: [],
      },
    ]),
  );

  const documents = await runtime.runPromise(
    repository.findDocuments(
      userId,
      ["appearance", "general", "sounds", "timers"],
      [scope],
    ),
  );

  expect(
    Object.fromEntries(
      documents.map((document) => [
        document.domain,
        {
          overrides: document.overrides,
          schemaVersion: document.schemaVersion,
        },
      ]),
    ),
  ).toEqual({
    appearance: {
      overrides: { theme: "dark", chat: { fontScalePercent: 110 } },
      schemaVersion: 3,
    },
    general: {
      overrides: { allowWorldSelection: true, activityFeed: { paused: true } },
      schemaVersion: 1,
    },
    timers: { overrides: { timerFiltersEnabled: false }, schemaVersion: 1 },
  });
});

it("rejects a settings patch based on a stale read", async () => {
  const { documents } = await makeServices();
  const userId = crypto.randomUUID();
  const scope = { type: "USER", id: userId } as const;

  const patch = (
    set: Record<string, boolean>,
    expectedUpdatedAt: Date | null,
  ) =>
    runtime.runPromise(
      documents
        .patchPreferences(userId, {
          operations: [
            { domain: "general", scope, set, unset: [], expectedUpdatedAt },
          ],
        })
        .pipe(
          Effect.map(({ domains }) => domains.general?.updatedAt),
          Effect.catchTag("SettingsRequestError", (error) =>
            Effect.succeed(error.status),
          ),
        ),
    );

  const firstWrite = await patch({ allowWorldSelection: true }, null);
  expect(firstWrite).toBeInstanceOf(Date);

  await expect(patch({ allowWorldSelection: false }, null)).resolves.toBe(409);

  if (!(firstWrite instanceof Date)) throw new Error("No updatedAt");

  const secondWrite = await patch({ allowWorldSelection: false }, firstWrite);
  expect(secondWrite).toBeInstanceOf(Date);

  await expect(patch({ allowWorldSelection: true }, firstWrite)).resolves.toBe(
    409,
  );

  const stored = await runtime.runPromise(
    documents.getPreferences(userId, { domains: ["general"] }),
  );

  expect(stored.domains.general?.effective.allowWorldSelection).toBe(false);
});

it("grants guild settings only for Organizations that are operational", async () => {
  const userId = crypto.randomUUID();
  const operationalGuildId = crypto.randomUUID();
  const suspendedGuildId = crypto.randomUUID();
  const inactiveGuildId = crypto.randomUUID();
  const guildIds = [operationalGuildId, suspendedGuildId, inactiveGuildId];

  await runtime.runPromise(
    Effect.gen(function* () {
      const db = yield* ApiDatabase;

      yield* db.insert(guildTable).values([
        createGuildFixture({ id: operationalGuildId }),
        createGuildFixture({
          id: suspendedGuildId,
          suspendedAt: new Date(0),
          suspendedReason: "Terms violation",
        }),
        createGuildFixture({ id: inactiveGuildId, active: false }),
      ]);
      yield* db.insert(memberTable).values(
        guildIds.map((guildId) => {
          const { id: _id, ...member } = createMemberFixture({
            guildId,
            userId: `discord-${userId}`,
            globalUserId: userId,
          });

          return member;
        }),
      );
    }),
  );

  const repository = await runtime.runPromise(SettingsDocumentsRepository);

  const access = await Promise.all(
    guildIds.map((guildId) =>
      runtime.runPromise(repository.hasActiveGuildMembership(userId, guildId)),
    ),
  );

  expect(access).toEqual([true, false, false]);
  await expect(
    runtime.runPromise(repository.findActiveGuildMemberships(userId, guildIds)),
  ).resolves.toEqual([operationalGuildId]);
});
