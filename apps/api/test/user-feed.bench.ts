// oxlint-disable-next-line anti-slop-effect/no-service-constructor-imports -- Measure the production feed directly against the isolated database.
import { makeUserFeed } from "../src/users/user-feed.js";
import setup from "./bun.e2e.global-setup.js";
import { refreshOrganizationLootRecordFactsSql } from "./loot-fixtures.js";
// oxlint-disable-next-line anti-slop-effect/no-service-constructor-imports -- The benchmark shares the isolated integration fixture.
import { makeUserFeedFixture } from "./user-feed-fixtures.js";

const stop = await setup();

try {
  const { client, connect, seed, run, close } = makeUserFeedFixture();

  try {
    const database = await connect();
    const { guild, reader } = await seed();
    const other = await seed();
    await client.query(
      `INSERT INTO "GuildKillActivity" (id,"guildId",world,"npcId","npcName","npcType","npcLvl","occurredAt") SELECT $1||n,CASE WHEN n<=90000 THEN $2 ELSE $3 END,'tempest',n%200,'NPC',CASE WHEN n%2=0 THEN 'ELITE2'::"NpcType" ELSE 'HERO'::"NpcType" END,100,now()-(n%86400)*interval '1 second' FROM generate_series(1,270000)n`,
      [crypto.randomUUID(), guild.id, other.guild.id],
    );
    await client.query(
      `WITH npcs AS (INSERT INTO "NpcSnapshot" ("npcId",name,type,lvl,"gameVersion") SELECT n,'NPC '||n||$2,CASE WHEN n%2=0 THEN 'ELITE2'::"NpcType" ELSE 'HERO'::"NpcType" END,100,'pl' FROM generate_series(0,199)n RETURNING id,"npcId"),
      loots AS (INSERT INTO "Loot" ("uniqueId",world,"gameVersion",source,location,"updatedAt") SELECT $2||n,'tempest','pl','FIGHT','map',now() FROM generate_series(1,30000)n RETURNING id,world,"createdAt"),
      linked AS (INSERT INTO "LootNpc" ("lootId","npcSnapshotId") SELECT loots.id, npcs.id FROM loots JOIN npcs ON npcs."npcId"=loots.id%200)
      INSERT INTO "OrganizationLootRecord" ("lootId","guildId","createdAt","updatedAt","lootWorld","lootCreatedAt","lootRarityMask","npcTypeMask","npcVisibility") SELECT id,$1,now()-(id%86400)*interval '1 second',now(),world,"createdAt",0,0,'{[-1,0)}' FROM loots`,
      [guild.id, crypto.randomUUID()],
    );
    await client.query(
      `${refreshOrganizationLootRecordFactsSql} WHERE "guildId" = $1`,
      [guild.id],
    );
    await client.query(
      `ANALYZE "GuildKillActivity"; ANALYZE "OrganizationLootRecord"; ANALYZE "LootNpc"; ANALYZE "NpcSnapshot"`,
    );

    const read = makeUserFeed(database);
    const started = performance.now();
    const feed = await run(read(reader));
    const durationMs = performance.now() - started;
    const bytes = new TextEncoder().encode(JSON.stringify(feed)).byteLength;

    console.log(
      JSON.stringify({ durationMs, items: feed.items.length, bytes }),
    );

    if (feed.items.length < 20 || feed.items.length > 40 || bytes >= 60_000)
      throw new Error("Feed response exceeded the expected bounds");

    if (
      feed.items.some(
        (item) => item.guild.id !== guild.id || item.npc?.type !== "ELITE2",
      )
    )
      throw new Error("Feed contained a hidden record");
  } finally {
    await close();
  }
} finally {
  await stop();
}
