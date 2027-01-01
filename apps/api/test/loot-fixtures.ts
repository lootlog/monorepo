import { sql } from "drizzle-orm";
import { PgDialect, type PgInsertValue } from "drizzle-orm/pg-core";
import { guildLootRecordTable } from "../src/database/drizzle/loot.schema.js";
import { guildLootRecordFactsOf } from "../src/loots/loot-record-facts.js";

type GuildLootRecord = typeof guildLootRecordTable.$inferInsert;

type GuildLootRecordInsert = PgInsertValue<typeof guildLootRecordTable>;

export const createGuildLootRecordFixture = (
  overrides: Partial<GuildLootRecord> &
    Pick<GuildLootRecord, "lootId" | "guildId">,
): GuildLootRecordInsert => ({
  lootWorld: "test",
  lootCreatedAt: new Date(0),
  ...guildLootRecordFactsOf(overrides.lootId),
  updatedAt: new Date(0),
  ...overrides,
});

const facts = guildLootRecordFactsOf(guildLootRecordTable.lootId);

export const refreshGuildLootRecordFactsSql = new PgDialect().sqlToQuery(
  sql`UPDATE ${guildLootRecordTable} SET "lootRarityMask" = ${facts.lootRarityMask}, "npcTypeMask" = ${facts.npcTypeMask}, "npcVisibility" = ${facts.npcVisibility}`,
).sql;
