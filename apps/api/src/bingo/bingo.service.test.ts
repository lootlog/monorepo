import { describe, expect, it } from "bun:test";
import {
  BingoBoardStatus,
  BingoTileConditionKind,
} from "@lootlog/schema/bingo";
import { ItemRarityEnum } from "@lootlog/schema/item-rarity";
import { NpcTypeEnum } from "@lootlog/schema/npc-type";
import { Capability } from "@lootlog/schema/permissions";
import { eq, sql } from "drizzle-orm";
import { Effect } from "effect";
import { makeBingoEvaluator } from "#src/bingo/bingo-evaluator";
import type { HeroSpotClaimStore } from "#src/bingo/bingo-hero-spot";
import { makeBingoService } from "#src/bingo/bingo.service";
import {
  bingoBoardTable,
  bingoTileProgressTable,
  bingoTileTable,
} from "#src/database/drizzle/bingo.schema";
import {
  lootlogConfigNpcTable,
  lootlogConfigTable,
} from "#src/database/drizzle/loot.schema";
import {
  guildTable,
  memberTable,
} from "#src/database/drizzle/organization.schema";
import { createDatabaseBoundary } from "../../test/database-fixtures.js";

const NOOP_PUBLISHER = {
  publishRealtimeUpdate: () => Effect.void,
  signalMilestones: Effect.void,
};

const VIEWER = {
  discordId: "discord-user-1",
  permissions: [Capability.ADMIN],
};

describe("bingo world normalization", () => {
  it("normalizes mixed-case board worlds on create and update and matches signals case-insensitively", async () => {
    const boundary = await createDatabaseBoundary();

    try {
      const database = boundary.database;
      const now = new Date("2026-11-27T12:00:00.000Z");

      await boundary.run(
        database.insert(guildTable).values({
          id: "guild-1",
          name: "ATC",
          ownerId: VIEWER.discordId,
          updatedAt: now,
        }),
      );

      const [member] = await boundary.run(
        database
          .insert(memberTable)
          .values({
            userId: VIEWER.discordId,
            guildId: "guild-1",
            name: "Player",
            lastDiscordSyncAt: now,
            updatedAt: now,
          })
          .returning({ id: memberTable.id }),
      );

      if (!member) throw new Error("Member was not created");

      const service = makeBingoService(database, NOOP_PUBLISHER);
      const evaluator = makeBingoEvaluator(database, NOOP_PUBLISHER);

      const created = await boundary.run(
        service.createBoard("guild-1", VIEWER, {
          name: "ATC",
          world: "  Arkantes ",
          size: 3,
          populateStarterTiles: false,
          tiles: [
            {
              row: 0,
              col: 0,
              title: "Kill",
              condition: {
                kind: BingoTileConditionKind.KILL,
                targetCount: 5,
                npcTypes: [],
              },
            },
          ],
        }),
      );

      expect(created.board.world).toBe("arkantes");

      const tileId = created.tiles[0]?.id;

      if (!tileId) throw new Error("Tile was not created");

      await boundary.run(
        service.updateBoard("guild-1", created.board.id, VIEWER, {
          status: BingoBoardStatus.ACTIVE,
        }),
      );

      const evaluateKill = (world: string, offsetMs: number) =>
        boundary.run(
          evaluator.evaluateKill({
            guildId: "guild-1",
            memberId: member.id,
            world,
            npcId: 100,
            npcName: "Goblin",
            npcType: NpcTypeEnum.ELITE,
            npcLvl: 50,
            killedAt: new Date(now.getTime() + offsetMs),
          }),
        );

      const readCount = async () => {
        const [row] = await boundary.run(
          database
            .select({ currentCount: bingoTileProgressTable.currentCount })
            .from(bingoTileProgressTable)
            .where(eq(bingoTileProgressTable.tileId, tileId)),
        );

        return row?.currentCount ?? 0;
      };

      await evaluateKill("arkantes", 1_000);
      await evaluateKill("ARKANTES", 2_000);
      await evaluateKill("luvia", 3_000);
      expect(await readCount()).toBe(2);

      const updated = await boundary.run(
        service.updateBoard("guild-1", created.board.id, VIEWER, {
          world: "  GORDION ",
        }),
      );

      expect(updated.world).toBe("gordion");

      await evaluateKill("arkantes", 4_000);
      await evaluateKill("gordion", 5_000);
      expect(await readCount()).toBe(3);

      const cleared = await boundary.run(
        service.updateBoard("guild-1", created.board.id, VIEWER, {
          world: "   ",
        }),
      );

      expect(cleared.world).toBeNull();

      await evaluateKill("luvia", 6_000);
      expect(await readCount()).toBe(4);
    } finally {
      await boundary.dispose();
    }
  });

  it("normalizes existing BingoBoard world values in the backfill migration", async () => {
    const boundary = await createDatabaseBoundary();

    try {
      const database = boundary.database;
      const now = new Date("2026-11-27T12:00:00.000Z");

      await boundary.run(
        database.insert(guildTable).values({
          id: "guild-migration",
          name: "ATC",
          ownerId: VIEWER.discordId,
          updatedAt: now,
        }),
      );

      await boundary.run(
        database.insert(bingoBoardTable).values([
          {
            id: "board-mixed",
            guildId: "guild-migration",
            name: "Mixed",
            world: "  Arkantes ",
            updatedAt: now,
          },
          {
            id: "board-blank",
            guildId: "guild-migration",
            name: "Blank",
            world: "   ",
            updatedAt: now,
          },
          {
            id: "board-null",
            guildId: "guild-migration",
            name: "Null",
            world: null,
            updatedAt: now,
          },
        ]),
      );

      const migrationSql = await Bun.file(
        new URL(
          "../../drizzle/migrations/20261127212531_normalize_bingo_board_world/migration.sql",
          import.meta.url,
        ),
      ).text();

      await boundary.run(database.execute(sql.raw(migrationSql)));

      const rows = await boundary.run(
        database
          .select({ id: bingoBoardTable.id, world: bingoBoardTable.world })
          .from(bingoBoardTable)
          .where(eq(bingoBoardTable.guildId, "guild-migration")),
      );

      expect(new Map(rows.map((row) => [row.id, row.world]))).toEqual(
        new Map<string, string | null>([
          ["board-mixed", "arkantes"],
          ["board-blank", null],
          ["board-null", null],
        ]),
      );
    } finally {
      await boundary.dispose();
    }
  });
});

const createInMemoryHeroSpotClaim = (): HeroSpotClaimStore => {
  const claims = new Map<string, string>();

  return {
    claim: (key, value) =>
      Effect.sync(() => {
        const existing = claims.get(key);

        if (existing !== undefined) return existing;

        claims.set(key, value);

        return null;
      }),
  };
};

describe("bingo hero spotting", () => {
  it("credits only the first finder per organization and allows the next respawn after the cooldown", async () => {
    const boundary = await createDatabaseBoundary();

    try {
      const database = boundary.database;
      const now = new Date("2026-11-27T12:00:00.000Z");

      await boundary.run(
        database.insert(guildTable).values([
          {
            id: "guild-a",
            name: "Guild A",
            ownerId: "finder",
            updatedAt: now,
          },
          {
            id: "guild-b",
            name: "Guild B",
            ownerId: "other-guild-finder",
            updatedAt: now,
          },
        ]),
      );

      const insertedMembers = await boundary.run(
        database
          .insert(memberTable)
          .values([
            {
              userId: "finder",
              guildId: "guild-a",
              name: "Finder",
              lastDiscordSyncAt: now,
              updatedAt: now,
            },
            {
              userId: "helper",
              guildId: "guild-a",
              name: "Helper",
              lastDiscordSyncAt: now,
              updatedAt: now,
            },
            {
              userId: "other-guild-finder",
              guildId: "guild-b",
              name: "OtherFinder",
              lastDiscordSyncAt: now,
              updatedAt: now,
            },
          ])
          .returning({
            id: memberTable.id,
            userId: memberTable.userId,
          }),
      );

      const memberIdByDiscordId = new Map(
        insertedMembers.map((member) => [member.userId, member.id]),
      );

      const service = makeBingoService(database, NOOP_PUBLISHER);

      const createHeroBoard = async (guildId: string, ownerId: string) => {
        const viewer = { discordId: ownerId, permissions: [Capability.ADMIN] };

        const created = await boundary.run(
          service.createBoard(guildId, viewer, {
            name: "Hero Hunt",
            world: "arkantes",
            size: 3,
            populateStarterTiles: false,
            tiles: [
              {
                row: 0,
                col: 0,
                title: "Find 3 heroes",
                condition: {
                  kind: BingoTileConditionKind.HERO_SIGHTING,
                  targetCount: 3,
                  includeManual: false,
                },
              },
            ],
          }),
        );

        await boundary.run(
          service.updateBoard(guildId, created.board.id, viewer, {
            status: BingoBoardStatus.ACTIVE,
          }),
        );

        const tileId = created.tiles[0]?.id;

        if (!tileId) throw new Error("Tile was not created");

        return tileId;
      };

      const guildATileId = await createHeroBoard("guild-a", "finder");

      const guildBTileId = await createHeroBoard(
        "guild-b",
        "other-guild-finder",
      );

      const evaluator = makeBingoEvaluator(database, NOOP_PUBLISHER);

      const spot = (options: {
        readonly guildId: string;
        readonly discordId: string;
        readonly notificationId: string;
        readonly offsetMs: number;
      }) =>
        boundary.run(
          evaluator.evaluateHeroSighting({
            guildId: options.guildId,
            notificationId: options.notificationId,
            world: "Arkantes",
            npcId: 500,
            heroName: "Mroczny Patryk",
            heroLvl: 35,
            npcType: NpcTypeEnum.HERO,
            discordId: options.discordId,
            occurredAt: new Date(now.getTime() + options.offsetMs),
          }),
        );

      const readCounts = async (tileId: string) => {
        const rows = await boundary.run(
          database
            .select({
              memberId: bingoTileProgressTable.memberId,
              currentCount: bingoTileProgressTable.currentCount,
            })
            .from(bingoTileProgressTable)
            .where(eq(bingoTileProgressTable.tileId, tileId)),
        );

        return new Map(rows.map((row) => [row.memberId, row.currentCount]));
      };

      await spot({
        guildId: "guild-a",
        discordId: "finder",
        notificationId: "notif-1",
        offsetMs: 60_000,
      });

      await spot({
        guildId: "guild-a",
        discordId: "helper",
        notificationId: "notif-2",
        offsetMs: 65_000,
      });

      await spot({
        guildId: "guild-a",
        discordId: "finder",
        notificationId: "notif-3",
        offsetMs: 70_000,
      });

      await spot({
        guildId: "guild-a",
        discordId: "finder",
        notificationId: "notif-1",
        offsetMs: 60_000,
      });

      await spot({
        guildId: "guild-b",
        discordId: "other-guild-finder",
        notificationId: "notif-b-1",
        offsetMs: 65_000,
      });

      const finderId = memberIdByDiscordId.get("finder")!;
      const helperId = memberIdByDiscordId.get("helper")!;
      const otherGuildFinderId = memberIdByDiscordId.get("other-guild-finder")!;

      expect(await readCounts(guildATileId)).toEqual(new Map([[finderId, 1]]));
      expect(await readCounts(guildBTileId)).toEqual(
        new Map([[otherGuildFinderId, 1]]),
      );

      await spot({
        guildId: "guild-a",
        discordId: "helper",
        notificationId: "notif-4",
        offsetMs: 32 * 60_000,
      });

      expect(await readCounts(guildATileId)).toEqual(
        new Map([
          [finderId, 1],
          [helperId, 1],
        ]),
      );
    } finally {
      await boundary.dispose();
    }
  });

  it("blocks helpers via claim store even when the first finder already completed the tile", async () => {
    const boundary = await createDatabaseBoundary();

    try {
      const database = boundary.database;
      const now = new Date("2026-11-27T12:00:00.000Z");

      await boundary.run(
        database.insert(guildTable).values({
          id: "guild-completed",
          name: "Guild Completed",
          ownerId: "finder",
          updatedAt: now,
        }),
      );

      const insertedMembers = await boundary.run(
        database
          .insert(memberTable)
          .values([
            {
              userId: "finder",
              guildId: "guild-completed",
              name: "Finder",
              lastDiscordSyncAt: now,
              updatedAt: now,
            },
            {
              userId: "helper",
              guildId: "guild-completed",
              name: "Helper",
              lastDiscordSyncAt: now,
              updatedAt: now,
            },
          ])
          .returning({ id: memberTable.id, userId: memberTable.userId }),
      );

      const finderId = insertedMembers.find(
        (member) => member.userId === "finder",
      )!.id;

      const service = makeBingoService(database, NOOP_PUBLISHER);
      const viewer = { discordId: "finder", permissions: [Capability.ADMIN] };

      const created = await boundary.run(
        service.createBoard("guild-completed", viewer, {
          name: "Hero Race",
          world: "arkantes",
          size: 3,
          populateStarterTiles: false,
          tiles: [
            {
              row: 0,
              col: 0,
              title: "Find 1 hero",
              condition: {
                kind: BingoTileConditionKind.HERO_SIGHTING,
                targetCount: 1,
                includeManual: false,
              },
            },
          ],
        }),
      );

      await boundary.run(
        service.updateBoard("guild-completed", created.board.id, viewer, {
          status: BingoBoardStatus.ACTIVE,
        }),
      );

      const tileId = created.tiles[0]!.id;

      const evaluator = makeBingoEvaluator(
        database,
        NOOP_PUBLISHER,
        createInMemoryHeroSpotClaim(),
      );

      await boundary.run(
        evaluator.evaluateHeroSighting({
          guildId: "guild-completed",
          notificationId: "notif-hero-1",
          world: "arkantes",
          npcId: 500,
          heroName: "Karmazynowy Mściciel",
          heroLvl: 45,
          npcType: NpcTypeEnum.HERO,
          discordId: "finder",
          occurredAt: new Date(now.getTime() + 60_000),
        }),
      );

      await boundary.run(
        evaluator.evaluateHeroSighting({
          guildId: "guild-completed",
          notificationId: "notif-hero-2",
          world: "arkantes",
          npcId: 501,
          heroName: "Mroczny Patryk",
          heroLvl: 35,
          npcType: NpcTypeEnum.HERO,
          discordId: "finder",
          occurredAt: new Date(now.getTime() + 120_000),
        }),
      );

      await boundary.run(
        evaluator.evaluateHeroSighting({
          guildId: "guild-completed",
          notificationId: "notif-hero-2-helper",
          world: "arkantes",
          npcId: 501,
          heroName: "Mroczny Patryk",
          heroLvl: 35,
          npcType: NpcTypeEnum.HERO,
          discordId: "helper",
          occurredAt: new Date(now.getTime() + 125_000),
        }),
      );

      const rows = await boundary.run(
        database
          .select({
            memberId: bingoTileProgressTable.memberId,
            currentCount: bingoTileProgressTable.currentCount,
          })
          .from(bingoTileProgressTable)
          .where(eq(bingoTileProgressTable.tileId, tileId)),
      );

      expect(rows).toEqual([{ memberId: finderId, currentCount: 1 }]);
    } finally {
      await boundary.dispose();
    }
  });
});

describe("bingo loot collection", () => {
  const seedBoard = async (
    boundary: Awaited<ReturnType<typeof createDatabaseBoundary>>,
    guildId: string,
  ) => {
    const database = boundary.database;
    const now = new Date("2026-12-11T12:00:00.000Z");

    await boundary.run(
      database.insert(guildTable).values({
        id: guildId,
        name: "ATC",
        ownerId: VIEWER.discordId,
        updatedAt: now,
      }),
    );

    await boundary.run(
      database.insert(memberTable).values({
        userId: VIEWER.discordId,
        guildId,
        name: "Player",
        lastDiscordSyncAt: now,
        updatedAt: now,
      }),
    );

    const service = makeBingoService(database, NOOP_PUBLISHER);

    const created = await boundary.run(
      service.createBoard(guildId, VIEWER, {
        name: "Loot",
        size: 3,
        populateStarterTiles: false,
        tiles: [
          {
            row: 0,
            col: 0,
            title: "Unikaty z E2",
            condition: {
              kind: BingoTileConditionKind.LOOT,
              targetCount: 10,
              rarities: [ItemRarityEnum.UNIQUE],
              npcTypes: [NpcTypeEnum.ELITE2],
            },
          },
          {
            row: 0,
            col: 1,
            title: "Heroiki",
            condition: {
              kind: BingoTileConditionKind.LOOT,
              targetCount: 3,
              rarities: [ItemRarityEnum.HEROIC],
              npcTypes: [],
            },
          },
        ],
      }),
    );

    return { service, board: created.board, now };
  };

  it("returns the organization's loot collection only to viewers who manage the board", async () => {
    const boundary = await createDatabaseBoundary();

    try {
      const { service, board, now } = await seedBoard(boundary, "guild-loot");

      await boundary.run(
        boundary.database
          .insert(lootlogConfigTable)
          .values({ id: "guild-loot", updatedAt: now }),
      );

      await boundary.run(
        boundary.database.insert(lootlogConfigNpcTable).values({
          lootlogConfigId: "guild-loot",
          npcType: NpcTypeEnum.ELITE2,
          allowedRarities: [ItemRarityEnum.LEGENDARY, ItemRarityEnum.HEROIC],
          updatedAt: now,
        }),
      );

      const managed = await boundary.run(
        service.getBoard("guild-loot", board.id, VIEWER),
      );

      expect(
        managed.lootCollection?.map(({ npcType, allowedRarities }) => ({
          npcType,
          allowedRarities,
        })),
      ).toEqual([
        {
          npcType: NpcTypeEnum.ELITE2,
          allowedRarities: [ItemRarityEnum.LEGENDARY, ItemRarityEnum.HEROIC],
        },
      ]);

      const member = await boundary.run(
        service.getBoard("guild-loot", board.id, {
          discordId: VIEWER.discordId,
          permissions: [Capability.LOOTLOG_ACCESS],
        }),
      );

      expect(member.lootCollection).toBeNull();
    } finally {
      await boundary.dispose();
    }
  });

  it("drops the upgraded rarity from loot tiles in the migration", async () => {
    const boundary = await createDatabaseBoundary();

    try {
      const database = boundary.database;
      const { board } = await seedBoard(boundary, "guild-upgraded");

      await boundary.run(
        database.execute(sql`
          UPDATE "BingoTile"
          SET "condition" = jsonb_set(
            "condition",
            '{rarities}',
            CASE "col"
              WHEN 0 THEN '["UNIQUE", "UPGRADED"]'::jsonb
              ELSE '["UPGRADED"]'::jsonb
            END
          )
          WHERE "boardId" = ${board.id}
        `),
      );

      const migrationSql = await Bun.file(
        new URL(
          "../../drizzle/migrations/20261211083651_drop_bingo_upgraded_rarity/migration.sql",
          import.meta.url,
        ),
      ).text();

      for (const statement of migrationSql.split("--> statement-breakpoint")) {
        await boundary.run(database.execute(sql.raw(statement)));
      }

      const rows = await boundary.run(
        database
          .select({
            col: bingoTileTable.col,
            conditionKind: bingoTileTable.conditionKind,
            condition: bingoTileTable.condition,
          })
          .from(bingoTileTable)
          .where(eq(bingoTileTable.boardId, board.id))
          .orderBy(bingoTileTable.col),
      );

      expect(rows).toEqual([
        {
          col: 0,
          conditionKind: BingoTileConditionKind.LOOT,
          condition: {
            kind: BingoTileConditionKind.LOOT,
            targetCount: 10,
            rarities: [ItemRarityEnum.UNIQUE],
            npcTypes: [NpcTypeEnum.ELITE2],
          },
        },
        {
          col: 1,
          conditionKind: BingoTileConditionKind.MANUAL,
          condition: { kind: BingoTileConditionKind.MANUAL, targetCount: 3 },
        },
      ]);
    } finally {
      await boundary.dispose();
    }
  });
});
