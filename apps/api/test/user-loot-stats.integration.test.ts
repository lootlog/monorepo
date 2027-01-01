import { requireIsolatedTestDatabase } from "./isolated-test-database.js";
import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import { eq } from "drizzle-orm";
import { organizationLootRecordTable } from "#src/database/drizzle/loot.schema";
import {
  buildUserLootIdsQuery,
  buildUserLootPresenceQuery,
} from "#src/loots/query/loot-stats-query";
import { Client } from "pg";
import { ManagedRuntime, Schema } from "effect";
import { Capability } from "@lootlog/schema/permissions";
import { refreshOrganizationLootRecordFactsSql } from "./loot-fixtures.js";
import { ApiDatabase, ApiDatabaseLive } from "#src/database/drizzle/database";
import { makeUserLootStats } from "#src/loots/query/user-loot-stats";
import { getKillNpcId } from "@lootlog/domain/npc-identity";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

const client = new Client({ connectionString: requireIsolatedTestDatabase() });

const runtime = ManagedRuntime.make(ApiDatabaseLive);

let database: typeof ApiDatabase.Service;

const Ids = Schema.Array(Schema.Struct({ id: Schema.Finite }));

const one = async (sql: string, values: unknown[]) => {
  const [row] = Schema.decodeSync(Ids)((await client.query(sql, values)).rows);

  if (!row) throw new Error("Missing fixture row");

  return row.id;
};

const organization = async (user: string) => {
  const guildId = crypto.randomUUID(),
    roleId = crypto.randomUUID();

  await client.query(
    `INSERT INTO "Guild" (id,name,"ownerId","updatedAt") VALUES ($1,'Org',$2,now())`,
    [guildId, crypto.randomUUID()],
  );

  const memberId = await one(
    `INSERT INTO "Member" ("userId","guildId",name,"globalUserId","updatedAt") VALUES ($1,$2,'Member',$1,now()) RETURNING id`,
    [user, guildId],
  );

  await client.query(
    `INSERT INTO "Role" (id,"guildId",name,permissions,"lvlRangeFrom","lvlRangeTo","updatedAt") VALUES ($1,$2,'Reader',$3::"Permission"[],0,150,now())`,
    [
      roleId,
      guildId,
      [
        Capability.LOOTLOG_ACCESS,
        Capability.LOOTLOG_LOOTS_READ,
        Capability.LOOTLOG_LOOTS_HEROES_READ,
      ],
    ],
  );
  await client.query(`INSERT INTO "_MemberToRole" ("A","B") VALUES ($1,$2)`, [
    memberId,
    roleId,
  ]);

  return guildId;
};

const loot = async (options: {
  guildIds: string[];
  characterId: number;
  name?: string;
  npc?: { type?: string; lvl?: number };
  world?: string;
  archived?: boolean;
  party?: boolean;
  partnerId?: number;
  shared?: boolean;
  legacy?: boolean;
  dialog?: boolean;
  createdAt?: string;
}) => {
  const world = options.world ?? "tempest";

  const lootId = await one(
    `INSERT INTO "Loot" ("uniqueId",world,"gameVersion",source,location,"createdAt","updatedAt") VALUES ($1,$2,'pl',$3::"LootSource",'map',coalesce($4::timestamp,now()::timestamp),now()) RETURNING id`,
    [
      crypto.randomUUID(),
      world,
      options.dialog ? "DIALOG" : "FIGHT",
      options.createdAt,
    ],
  );

  for (const guildId of options.guildIds)
    await client.query(
      `INSERT INTO "OrganizationLootRecord" ("lootId","guildId","archivedAt","updatedAt","lootWorld","lootCreatedAt","lootRarityMask","npcTypeMask","npcVisibility")
       SELECT $1,$2,$3,now(),world,"createdAt",0,0,'{[-1,0)}' FROM "Loot" WHERE id = $1`,
      [lootId, guildId, options.archived ? fixedNow : null],
    );

  await client.query(
    `WITH npc AS (INSERT INTO "NpcSnapshot" ("npcId",name,type,lvl,"gameVersion") VALUES (7,'Hero',$2::"NpcType",$3,'pl') RETURNING id)
    INSERT INTO "LootNpc" ("lootId","npcSnapshotId","runtimeNpcId") SELECT $1,id,$4::integer FROM npc`,
    [
      lootId,
      options.npc?.type ?? "HERO",
      options.npc?.lvl ?? 100,
      options.legacy ? null : 77,
    ],
  );
  const hid = crypto.randomUUID();

  await client.query(
    `WITH item AS (INSERT INTO "ItemSnapshot" ("itemId","statsHash",name,icon,"statRaw","statsSnapshot","itemType",lvl,rarity,"gameVersion") VALUES (9,$2,'Legend','legend.png','','{}'::jsonb,'Sword',100,'LEGENDARY','pl') RETURNING id)
    INSERT INTO "LootItem" ("lootId","itemSnapshotId",hid) SELECT $1,id,$2 FROM item`,
    [lootId, hid],
  );
  await client.query(
    `${refreshOrganizationLootRecordFactsSql} WHERE "lootId" = $1`,
    [lootId],
  );
  await client.query(
    `WITH player AS (INSERT INTO "PlayerSnapshot" (world,"accountId","characterId","snapshotHash",name) VALUES ($2,1,$3,$4,$5) RETURNING id)
    INSERT INTO "LootPlayer" ("lootId","playerSnapshotId") SELECT $1,id FROM player`,
    [
      lootId,
      world,
      options.characterId,
      crypto.randomUUID(),
      options.name ?? "Hunter",
    ],
  );

  if (options.party)
    await client.query(
      `WITH player AS (INSERT INTO "PlayerSnapshot" (world,"accountId","characterId","snapshotHash",name) VALUES ($2,2,$3,$4,'Partner') RETURNING id)
      INSERT INTO "LootPlayer" ("lootId","playerSnapshotId") SELECT $1,id FROM player`,
      [
        lootId,
        world,
        options.partnerId ?? nextCharacterId++,
        crypto.randomUUID(),
      ],
    );

  if (options.shared)
    await client.query(`UPDATE "Loot" SET "lootShare"=$2::jsonb WHERE id=$1`, [
      lootId,
      JSON.stringify({ [`${options.characterId}1`]: [hid] }),
    ]);

  return lootId;
};

let nextCharacterId = 1000;

const registerCharacter = (user: string, characterId: number, accountId = 1) =>
  client.query(
    `INSERT INTO "UserCharactersLootlogSettings" ("userId","accountId","characterId","updatedAt") VALUES ($1,$3,$2,now())`,
    [user, String(characterId), String(accountId)],
  );

const stats = (
  user: string,
  query: {
    world?: string;
    characterId?: string;
    excludedCharacters?: string;
  } = {},
) =>
  runtime.runPromise(makeUserLootStats(database)(user, { days: 7, ...query }));

describe("personal loot statistics", () => {
  beforeAll(async () => {
    await client.connect();
    database = await runtime.runPromise(ApiDatabase);
  });
  afterAll(async () => {
    await client.end();
    await runtime.dispose();
  });

  it("counts each fight of the user's characters once, only as their Organizations let them see it", async () => {
    const user = crypto.randomUUID();
    const character = nextCharacterId++;
    const stranger = nextCharacterId++;
    const first = await organization(user);
    const second = await organization(user);
    const foreign = await organization(crypto.randomUUID());
    await registerCharacter(user, character);

    await loot({ guildIds: [first, second], characterId: character });
    await loot({ guildIds: [foreign], characterId: character });
    await loot({
      guildIds: [first],
      characterId: character,
      npc: { type: "TITAN" },
    });
    await loot({
      guildIds: [first],
      characterId: character,
      npc: { lvl: 200 },
    });
    await loot({ guildIds: [first], characterId: character, archived: true });
    await loot({ guildIds: [first], characterId: character, dialog: true });
    await loot({ guildIds: [first], characterId: stranger });

    const result = await stats(user);

    expect(result.overview).toMatchObject({
      totalLoots: 1,
      totalItems: 1,
      legendaryItems: 1,
    });
    expect(result.legends).toEqual([
      expect.objectContaining({ name: "Legend", count: 1 }),
    ]);
    expect(result.topNpcs).toEqual([
      expect.objectContaining({ name: "Hero", count: 1 }),
    ]);
    expect((await stats(crypto.randomUUID())).overview.totalLoots).toBe(0);
  });

  it("selects fights by creation time even when loot IDs cross the period boundaries", async () => {
    const discordId = crypto.randomUUID();
    const guildId = await organization(discordId);
    const characterId = nextCharacterId++;
    await registerCharacter(discordId, characterId);

    const fight = (createdAt: string) =>
      loot({ guildIds: [guildId], characterId, createdAt });

    const inside = await fight("2030-01-01 00:00:00.001");
    const start = await fight("2030-01-01 00:00:00");
    const before = await fight("2029-12-31 23:59:59.999");
    const end = await fight("2030-01-02 00:00:00");
    await fight("2029-12-31 23:59:59.998");
    await client.query(
      `UPDATE "LootPlayer" p SET "lootCreatedAt" = l."createdAt"
       FROM "Loot" l WHERE p."lootId" = l.id AND l.id = ANY($1::int[])`,
      [[start, before, end]],
    );

    const options = {
      discordId,
      start: "2030-01-01T01:00:00+01:00",
      end: "2030-01-02T01:00:00+01:00",
      visibleRecord: eq(organizationLootRecordTable.guildId, guildId),
    };

    const fights = await runtime.runPromise(
      buildUserLootIdsQuery(database, options),
    );

    const presence = await runtime.runPromise(
      buildUserLootPresenceQuery(database, options),
    );

    for (const rows of [fights, presence]) {
      expect(rows.map((row) => row.lootId).sort((a, b) => a - b)).toEqual([
        inside,
        start,
      ]);
    }
  });

  it("excludes a substitute's solo fights and catches but keeps shared fights and the same ID on another world", async () => {
    const user = crypto.randomUUID();
    const substitute = nextCharacterId++;
    const main = nextCharacterId++;
    const guildIds = [await organization(user)];
    await registerCharacter(user, substitute);
    await registerCharacter(user, main, 2);
    const fight = { guildIds, characterId: substitute };
    await loot(fight);
    await loot({ ...fight, world: "aldous" });
    await loot({ ...fight, party: true, partnerId: main, shared: true });
    await client.query(
      `INSERT INTO "UserCharacterKillBucket" ("periodStart","discordUserId",world,"characterId","npcId","npcName","npcType","npcLvl",kills,"lastKilledAt") VALUES (now(),$1,'tempest',$2,77,'Hero','HERO',100,3,now()), (now(),$1,'tempest',$3,77,'Hero','HERO',100,7,now())`,
      [user, String(main), String(substitute)],
    );

    const filtered = await stats(user, {
      excludedCharacters: `tempest:${substitute}`,
    });

    expect(filtered.overview).toMatchObject({
      totalLoots: 2,
      caughtLegendaryItems: 1,
    });
    expect(
      filtered.legends.find((row) => row.world === "tempest"),
    ).toMatchObject({ count: 1, caught: 0, caughtBy: [], npcKills: 3 });
    expect(filtered.legends.find((row) => row.world === "aldous")?.caught).toBe(
      1,
    );
    expect(filtered.characters).toContainEqual({
      world: "tempest",
      characterId: String(substitute),
      name: "Hunter",
    });
  });

  it("narrows to one character on its world", async () => {
    const user = crypto.randomUUID();
    const main = nextCharacterId++;
    const alt = nextCharacterId++;
    const guildId = await organization(user);
    await registerCharacter(user, main);
    await registerCharacter(user, alt);
    await loot({ guildIds: [guildId], characterId: main });
    await loot({ guildIds: [guildId], characterId: alt, world: "aldous" });

    expect((await stats(user)).overview.totalLoots).toBe(2);
    expect(
      (await stats(user, { world: "tempest", characterId: String(main) }))
        .overview.totalLoots,
    ).toBe(1);
    expect(
      (await stats(user, { world: "tempest", characterId: String(alt) }))
        .overview.totalLoots,
    ).toBe(0);
  });

  it("counts as caught what the loot share gives the user's character or a solo fight leaves them, naming that character, beside their kills of the monster", async () => {
    const user = crypto.randomUUID();
    const character = nextCharacterId++;
    const archer = nextCharacterId++;
    const guildId = await organization(user);
    await registerCharacter(user, character);
    await registerCharacter(user, archer);

    await loot({ guildIds: [guildId], characterId: character });
    await loot({
      guildIds: [guildId],
      characterId: archer,
      name: "Archer",
      party: true,
      shared: true,
    });
    await loot({ guildIds: [guildId], characterId: character, party: true });
    await client.query(
      `INSERT INTO "UserKillBucket" ("periodStart","discordUserId",world,"npcId","npcName","npcType","npcLvl",kills,"lastKilledAt") VALUES (now(),$1,'tempest',77,'Hero','HERO',100,30,now())`,
      [user],
    );

    const all = await stats(user);

    expect(all.overview).toMatchObject({
      legendaryItems: 3,
      caughtLegendaryItems: 2,
    });
    expect(all.legends).toEqual([
      expect.objectContaining({
        name: "Legend",
        world: "tempest",
        npc: expect.objectContaining({ id: 77, name: "Hero" }),
        count: 3,
        caught: 2,
        caughtBy: [
          { characterId: String(archer), name: "Archer", caught: 1 },
          { characterId: String(character), name: "Hunter", caught: 1 },
        ],
        npcKills: 30,
      }),
    ]);
  });

  it("names a catching character as the user's visible loots last saw it", async () => {
    const user = crypto.randomUUID();
    const character = nextCharacterId++;
    const guildId = await organization(user);
    const otherGuildId = await organization(crypto.randomUUID());
    await registerCharacter(user, character);

    await loot({ guildIds: [guildId], characterId: character, name: "Archer" });
    await loot({
      guildIds: [otherGuildId],
      characterId: character,
      name: "Renamed",
    });

    const result = await stats(user);

    expect(result.legends).toEqual([
      expect.objectContaining({
        caughtBy: [
          { characterId: String(character), name: "Archer", caught: 1 },
        ],
      }),
    ]);
  });

  it("sets a colossus legend against the kills recorded under its stable id", async () => {
    const user = crypto.randomUUID();
    const character = nextCharacterId++;
    const guildId = await organization(user);
    await registerCharacter(user, character);
    await loot({
      guildIds: [guildId],
      characterId: character,
      npc: { type: "COLOSSUS" },
    });
    await client.query(
      `INSERT INTO "UserKillBucket" ("periodStart","discordUserId",world,"npcId","npcName","npcType","npcLvl",kills,"lastKilledAt") VALUES (now(),$1,'tempest',$2,'Hero','COLOSSUS',100,12,now())`,
      [user, getKillNpcId({ id: 77, name: "Hero" }, "COLOSSUS")],
    );

    await client.query(
      `INSERT INTO "UserKillBucket" ("periodStart","discordUserId",world,"npcId","npcName","npcType","npcLvl",kills,"lastKilledAt") VALUES (now(),$1,'tempest',5,'Unlucky','ELITE2',100,40,now())`,
      [user],
    );

    const result = await stats(user);

    expect(result.legends).toEqual([expect.objectContaining({ npcKills: 12 })]);
    expect(result.monsters).toEqual([
      expect.objectContaining({
        npc: expect.objectContaining({ name: "Unlucky" }),
        kills: 40,
        legends: 0,
        caught: 0,
      }),
      expect.objectContaining({
        npc: expect.objectContaining({
          id: getKillNpcId({ id: 77, name: "Hero" }, "COLOSSUS"),
        }),
        kills: 12,
        legends: 1,
        caught: 1,
      }),
    ]);
  });

  it("counts a legend reported by template id with the same monster's kills", async () => {
    const user = crypto.randomUUID();
    const character = nextCharacterId++;
    const guildId = await organization(user);
    await registerCharacter(user, character);
    await loot({ guildIds: [guildId], characterId: character });
    await loot({ guildIds: [guildId], characterId: character, legacy: true });
    await client.query(
      `INSERT INTO "UserKillBucket" ("periodStart","discordUserId",world,"npcId","npcName","npcType","npcLvl",kills,"lastKilledAt") VALUES (now(),$1,'tempest',77,'Hero','HERO',100,50,now())`,
      [user],
    );

    const result = await stats(user);

    expect(result.legends).toEqual([
      expect.objectContaining({
        count: 2,
        npcKills: 50,
        npc: expect.objectContaining({ id: 77 }),
      }),
    ]);
    expect(result.monsters).toEqual([
      expect.objectContaining({ kills: 50, legends: 2 }),
    ]);
  });

  it("lists a non-boss that dropped a legend only on the world it dropped it", async () => {
    const user = crypto.randomUUID();
    const character = nextCharacterId++;
    const guildId = await organization(user);
    await registerCharacter(user, character);
    await loot({
      guildIds: [guildId],
      characterId: character,
      npc: { type: "ELITE" },
    });
    await client.query(
      `INSERT INTO "UserKillBucket" ("periodStart","discordUserId",world,"npcId","npcName","npcType","npcLvl",kills,"lastKilledAt") VALUES (now(),$1,'tempest',77,'Hero','ELITE',100,7,now()),(now(),$1,'aldous',77,'Hero','ELITE',100,9,now())`,
      [user],
    );

    expect((await stats(user)).monsters).toEqual([
      expect.objectContaining({ world: "tempest", kills: 7, legends: 1 }),
    ]);
  });
});
