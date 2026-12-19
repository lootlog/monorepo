import { afterEach, beforeEach, expect, it, setSystemTime } from "bun:test";
import { Effect, Result } from "effect";
import { and, eq } from "drizzle-orm";
import { createAccessPolicy } from "@lootlog/domain/access-policy";
import { Capability } from "@lootlog/schema/permissions";
import { createDatabaseBoundary } from "../../test/database-fixtures.js";
import {
  createGuildFixture,
  createMemberFixture,
} from "../../test/organization-fixtures.js";
import {
  guildTable,
  memberTable,
  memberToRoleTable,
  roleTable,
} from "#src/database/drizzle/organization.schema";
import { playerSnapshotTable } from "#src/database/drizzle/loot.schema";
import {
  timerTable,
  timerHistoryEntryTable,
} from "#src/database/drizzle/timer.schema";
import { makeAllTimerList } from "./timer-list.data-layer.js";
import { makeResetTimer } from "./timer-reset.data-layer.js";
import { makeDeleteTimer } from "./timer-delete.data-layer.js";
import { makeRestoreTimer } from "./timer-restore.data-layer.js";
import { makeTimerHistory } from "./timer-history.data-layer.js";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => setSystemTime(fixedNow));

afterEach(() => setSystemTime());

it.each([
  {
    name: "outside role level",
    read: Capability.LOOTLOG_TIMERS_HEROES_READ,
    max: 100,
    allowed: false,
  },
  {
    name: "missing hero read capability",
    read: Capability.LOOTLOG_TIMERS_READ,
    max: 500,
    allowed: false,
  },
  {
    name: "visible hero",
    read: Capability.LOOTLOG_TIMERS_HEROES_READ,
    max: 500,
    allowed: true,
  },
  {
    name: "visible hero with only tier read access",
    read: Capability.LOOTLOG_TIMERS_HEROES_READ,
    max: 500,
    allowed: true,
    tierOnly: true,
  },
  { name: "administrator", read: Capability.ADMIN, max: 100, allowed: true },
])(
  "preserves source visibility and world isolation for timer mutations: $name",
  async ({ read, max, allowed, tierOnly }) => {
    const boundary = await createDatabaseBoundary();

    try {
      const database = boundary.database;
      const now = new Date(fixedNow);
      const guild = createGuildFixture();
      const member = createMemberFixture({ globalUserId: "user" });
      const previousMember = createMemberFixture({ id: 2, userId: "previous" });
      await boundary.run(database.insert(guildTable).values(guild));
      await boundary.run(
        database.insert(memberTable).values([member, previousMember]),
      );

      const previousActor = {
        id: 100,
        world: "world",
        accountId: 10,
        characterId: 20,
        snapshotHash: "previous-actor",
        name: "Previous character",
      };

      await boundary.run(
        database
          .insert(playerSnapshotTable)
          .values([
            previousActor,
            { ...previousActor, id: 101, world: "other-world" },
          ]),
      );

      const roles = await boundary.run(
        database
          .insert(roleTable)
          .values({
            id: "role",
            guildId: guild.id,
            name: "Role",
            lvlRangeFrom: 1,
            lvlRangeTo: max,
            permissions: [
              ...(tierOnly ? [] : [Capability.LOOTLOG_TIMERS_READ]),
              read,
              Capability.LOOTLOG_TIMERS_RESET,
              Capability.LOOTLOG_TIMERS_WRITE,
              Capability.LOOTLOG_MANAGE,
            ],
            updatedAt: now,
          })
          .returning(),
      );

      await boundary.run(
        database.insert(memberToRoleTable).values({ A: member.id, B: "role" }),
      );

      const access = {
        guild,
        userId: "user",
        discordId: member.userId,
        roles,
        accessPolicy: createAccessPolicy({
          capabilities: roles.flatMap((role) => role.permissions),
        }),
      };

      const [timer] = await boundary.run(
        database
          .insert(timerTable)
          .values({
            guildId: guild.id,
            createdById: previousMember.id,
            actorCharacterSnapshotId: previousActor.id,
            actorCharacterLvl: 300,
            npcId: 300,
            timerKey: "300:hero",
            world: "world",
            npc: { id: 300, name: "Hero", lvl: 300, type: "HERO" },
            minSpawnTime: now,
            maxSpawnTime: new Date(now.getTime() + 60_000),
            latestRespBaseSeconds: 60,
            updatedAt: now,
          })
          .returning(),
      );

      if (!timer) throw new Error("Timer fixture missing");

      const otherWorldTimer = {
        ...timer,
        world: "other-world",
        actorCharacterSnapshotId: 101,
      };

      await boundary.run(database.insert(timerTable).values(otherWorldTimer));

      const timerCondition = and(
        eq(timerTable.timerKey, timer.timerKey),
        eq(timerTable.world, timer.world),
      );

      const readOtherWorldTimer = () =>
        boundary.run(
          database
            .select()
            .from(timerTable)
            .where(eq(timerTable.world, otherWorldTimer.world)),
        );

      const publications: string[] = [];

      const ports = {
        invalidateList: () => Effect.succeed(0),
        publish: (key: string) =>
          Effect.sync(() => {
            publications.push(key);
          }),
      };

      const list = makeAllTimerList(database);

      const readTimers = async () => {
        const result = await boundary.run(
          list({ userId: "user", discordId: member.userId }, "world").pipe(
            Effect.result,
          ),
        );

        if (tierOnly) {
          expect(result).toMatchObject({
            failure: { kind: "forbidden", body: { code: "FORBIDDEN" } },
          });

          return [];
        }

        return Result.getOrThrow(result);
      };

      const visibleCount = allowed && !tierOnly ? 1 : 0;
      expect(await readTimers()).toHaveLength(visibleCount);

      const reset = makeResetTimer(database, {
        ...ports,
        withLock: (_key, operation) => operation,
      });

      const remove = makeDeleteTimer(database, ports);
      const restore = makeRestoreTimer(database, ports);
      const timerHistory = makeTimerHistory(database);

      const resetResult = await boundary.run(
        reset(access, timer.timerKey, { world: timer.world }).pipe(
          Effect.result,
        ),
      );

      expect(resetResult._tag).toBe(allowed ? "Success" : "Failure");
      const afterReset = await readTimers();
      expect(afterReset).toHaveLength(visibleCount);
      afterReset.forEach((listedTimer) => {
        expect(listedTimer.member?.id).toBe(member.id);
        expect(listedTimer).not.toHaveProperty("actorCharacter");
      });
      expect(await readOtherWorldTimer()).toEqual([otherWorldTimer]);

      if (allowed) {
        const [persistedReset] = await boundary.run(
          database.select().from(timerTable).where(timerCondition),
        );

        expect(persistedReset).toMatchObject({
          wasReset: true,
          createdById: member.id,
          actorCharacterSnapshotId: null,
          actorCharacterLvl: null,
        });
      }

      const deleteResult = await boundary.run(
        remove(access, timer.timerKey, timer.world).pipe(Effect.result),
      );

      expect(deleteResult._tag).toBe(allowed ? "Success" : "Failure");
      expect(await readTimers()).toEqual([]);
      expect(await readOtherWorldTimer()).toEqual([otherWorldTimer]);

      let history = await boundary.run(
        database.select().from(timerHistoryEntryTable),
      );

      if (!allowed) {
        expect(history).toHaveLength(0);
        expect(publications).toHaveLength(0);
        expect(
          (
            await boundary.run(
              database.select().from(timerTable).where(timerCondition),
            )
          )[0],
        ).toEqual(timer);
        await boundary.run(
          database
            .update(timerTable)
            .set({ deletedAt: now })
            .where(timerCondition),
        );
        history = await boundary.run(
          database
            .insert(timerHistoryEntryTable)
            .values({
              guildId: guild.id,
              world: timer.world,
              timerKey: timer.timerKey,
              npcId: timer.npcId,
              npc: timer.npc,
              action: "DELETE",
              actorMemberId: member.id,
              timerCreatedById: member.id,
              minSpawnTime: timer.minSpawnTime,
              maxSpawnTime: timer.maxSpawnTime,
              latestRespBaseSeconds: timer.latestRespBaseSeconds,
              latestRespawnRandomness: timer.latestRespawnRandomness,
            })
            .returning(),
        );
      }

      const deletion = history.find((entry) => entry.action === "DELETE");

      if (!deletion) throw new Error("Deletion fixture missing");

      const availableHistory = await boundary.run(
        timerHistory.getHistory(access, timer.world, timer.timerKey),
      );

      expect(
        availableHistory.find((entry) => entry.id === deletion.id),
      ).toEqual(
        allowed ? expect.objectContaining({ canRestore: true }) : undefined,
      );

      if (tierOnly) {
        await boundary.run(
          database.insert(timerHistoryEntryTable).values({
            ...deletion,
            id: undefined,
            timerKey: "999:hidden",
            npcId: 999,
            npc: { id: 999, name: "Hidden", lvl: 999, type: "HERO" },
          }),
        );

        expect(
          await boundary.run(
            timerHistory.getRecentHistory(access, timer.world, 1),
          ),
        ).toMatchObject([{ id: deletion.id, canRestore: true }]);
      }

      const restored = await boundary.run(
        restore(access, deletion.id).pipe(Effect.result),
      );

      expect(restored._tag).toBe(allowed ? "Success" : "Failure");
      expect(await readTimers()).toHaveLength(visibleCount);

      const [persisted] = await boundary.run(
        database.select().from(timerTable).where(timerCondition),
      );

      expect(persisted?.deletedAt).toEqual(allowed ? null : now);
      expect(publications).toHaveLength(allowed ? 6 : 0);

      if (allowed) {
        expect(persisted).toMatchObject({
          minSpawnTime: deletion.minSpawnTime,
          maxSpawnTime: deletion.maxSpawnTime,
        });
        expect(
          (
            await boundary.run(timerHistory.getRecentHistory(access, "world"))
          ).find((entry) => entry.id === deletion.id),
        ).toMatchObject({ canRestore: false });
      }

      if (allowed && read !== Capability.ADMIN) {
        for (const deletedAt of [null, now]) {
          const [hiddenCurrent] = await boundary.run(
            database
              .update(timerTable)
              .set({
                deletedAt,
                npc: { id: 300, name: "Hero", lvl: 999, type: "HERO" },
              })
              .where(timerCondition)
              .returning(),
          );

          const denied = await boundary.run(
            restore(access, deletion.id).pipe(Effect.result),
          );

          expect(Result.isFailure(denied)).toBe(true);
          expect(denied).toMatchObject({ failure: { kind: "not-found" } });
          expect(
            (
              await boundary.run(
                database.select().from(timerTable).where(timerCondition),
              )
            )[0],
          ).toEqual(hiddenCurrent);
          expect(publications).toHaveLength(6);
          expect(
            (
              await boundary.run(
                timerHistory.getHistory(access, timer.world, timer.timerKey),
              )
            ).find((entry) => entry.id === deletion.id),
          ).toMatchObject({ canRestore: false });
        }
      }
    } finally {
      await boundary.dispose();
    }
  },
);

it("only offers recovery for a complete deletion in its organization and world, with write access", async () => {
  const boundary = await createDatabaseBoundary();

  try {
    const database = boundary.database;
    const now = new Date(fixedNow);
    const guild = createGuildFixture();
    const otherGuild = createGuildFixture({ id: "guild-2" });
    const member = createMemberFixture({ globalUserId: "user" });
    const otherMember = createMemberFixture({ id: 2, guildId: otherGuild.id });
    await boundary.run(database.insert(guildTable).values([guild, otherGuild]));
    await boundary.run(
      database.insert(memberTable).values([member, otherMember]),
    );

    const access = {
      guild,
      userId: "user",
      discordId: member.userId,
      roles: [],
      accessPolicy: createAccessPolicy({ capabilities: [Capability.ADMIN] }),
    };

    const snapshot = {
      guildId: guild.id,
      world: "world",
      timerKey: "300:hero",
      npcId: 300,
      npc: { id: 300, name: "Hero", lvl: 300, type: "HERO" },
      createdById: member.id,
      minSpawnTime: new Date(now.getTime() - 120_000),
      maxSpawnTime: new Date(now.getTime() - 60_000),
      latestRespBaseSeconds: 60,
      latestRespawnRandomness: 10,
      updatedAt: now,
    };

    await boundary.run(
      database.insert(timerTable).values([
        { ...snapshot, deletedAt: now },
        { ...snapshot, world: "other-world" },
        { ...snapshot, guildId: otherGuild.id, createdById: otherMember.id },
      ]),
    );

    const [deletion] = await boundary.run(
      database
        .insert(timerHistoryEntryTable)
        .values({
          ...snapshot,
          action: "DELETE",
          actorMemberId: member.id,
          timerCreatedById: member.id,
        })
        .returning(),
    );

    if (!deletion) throw new Error("Deletion fixture missing");

    const history = makeTimerHistory(database);

    const readHistory = () =>
      boundary.run(history.getRecentHistory(access, snapshot.world));

    expect(await readHistory()).toMatchObject([
      { id: deletion.id, canRestore: true },
    ]);

    const roles = await boundary.run(
      database
        .insert(roleTable)
        .values({
          id: "reader",
          name: "Reader",
          guildId: guild.id,
          permissions: [
            Capability.LOOTLOG_TIMERS_READ,
            Capability.LOOTLOG_TIMERS_HEROES_READ,
          ],
          lvlRangeFrom: 1,
          lvlRangeTo: 500,
          updatedAt: now,
        })
        .returning(),
    );

    expect(
      await boundary.run(
        history.getRecentHistory(
          {
            ...access,
            roles,
            accessPolicy: createAccessPolicy({
              capabilities: roles.flatMap((role) => role.permissions),
            }),
          },
          snapshot.world,
        ),
      ),
    ).toMatchObject([{ id: deletion.id, canRestore: false }]);

    await boundary.run(
      database
        .update(timerHistoryEntryTable)
        .set({
          latestRespBaseSeconds: null,
        })
        .where(eq(timerHistoryEntryTable.id, deletion.id)),
    );
    expect(await readHistory()).toMatchObject([
      { id: deletion.id, canRestore: false },
    ]);

    const publications: string[] = [];

    const restore = makeRestoreTimer(database, {
      invalidateList: () => Effect.void,
      publish: (key) =>
        Effect.sync(() => {
          publications.push(key);
        }),
    });

    const incomplete = await boundary.run(
      restore(access, deletion.id).pipe(Effect.result),
    );

    expect(incomplete).toMatchObject({
      failure: {
        body: { code: "TIMER_HISTORY_ENTRY_CANNOT_BE_RESTORED" },
      },
    });
    expect(publications).toEqual([]);

    await boundary.run(
      database
        .update(timerHistoryEntryTable)
        .set({
          latestRespBaseSeconds: snapshot.latestRespBaseSeconds,
        })
        .where(eq(timerHistoryEntryTable.id, deletion.id)),
    );
    const restored = await boundary.run(restore(access, deletion.id));
    expect(restored).toMatchObject({
      guildId: snapshot.guildId,
      world: snapshot.world,
      minSpawnTime: snapshot.minSpawnTime,
      maxSpawnTime: snapshot.maxSpawnTime,
      deletedAt: null,
    });
    expect(publications).toHaveLength(2);
    expect(
      (await readHistory()).find((entry) => entry.id === deletion.id),
    ).toMatchObject({ canRestore: false });
  } finally {
    await boundary.dispose();
  }
});
