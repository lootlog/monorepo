import {
  and,
  countDistinct,
  eq,
  gte,
  isNull,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  itemSnapshotTable as item,
  lootItemTable as lootItem,
  lootSubmissionTable as submission,
  lootTable as loot,
  organizationLootRecordTable as record,
} from "#src/database/drizzle/loot.schema";
import { memberTable as member } from "#src/database/drizzle/organization.schema";
import { legend } from "./loot-stats-query.js";

type MemberLootSummaryDatabase = Pick<
  typeof ApiDatabase.Service,
  "select" | "$with" | "with"
>;

export const buildMemberLootSummaryQueries = (
  database: MemberLootSummaryDatabase,
  options: {
    guildId: string;
    dateFrom: Date | null;
    visibility?: SQL;
  },
) => {
  const scope = and(
    eq(record.guildId, options.guildId),
    isNull(record.archivedAt),
    options.visibility,
    options.dateFrom
      ? gte(loot.createdAt, sql.param(options.dateFrom))
      : undefined,
  );

  const totals = database
    .select({
      member_id: member.id,
      user_id: member.userId,
      name: member.name,
      avatar: member.avatar,
      total_loots: countDistinct(loot.id),
      legendary_loots:
        sql<number>`count(distinct ${loot.id}) filter (where ${legend})`.mapWith(
          Number,
        ),
      heroic_loots:
        sql<number>`count(distinct ${loot.id}) filter (where ${item.rarity} = 'HEROIC')`.mapWith(
          Number,
        ),
    })
    .from(loot)
    .innerJoin(record, eq(record.lootId, loot.id))
    .innerJoin(submission, eq(submission.organizationLootRecordId, record.id))
    .innerJoin(member, eq(member.id, submission.memberId))
    .innerJoin(lootItem, eq(lootItem.lootId, loot.id))
    .innerJoin(item, eq(item.id, lootItem.itemSnapshotId))
    .where(scope)
    .groupBy(member.id, member.userId, member.name, member.avatar);

  const rankedNotable = database.$with("ranked_notable_loots").as(
    database
      .select({
        memberId: member.id,
        itemName: item.name,
        rarity: item.rarity,
        createdAt: loot.createdAt,
        rank: sql<number>`row_number() over (partition by ${member.id} order by ${loot.createdAt} desc, case when ${legend} then 0 else 1 end asc, ${lootItem.id} desc)`.as(
          "rn",
        ),
      })
      .from(loot)
      .innerJoin(record, eq(record.lootId, loot.id))
      .innerJoin(submission, eq(submission.organizationLootRecordId, record.id))
      .innerJoin(member, eq(member.id, submission.memberId))
      .innerJoin(lootItem, eq(lootItem.lootId, loot.id))
      .innerJoin(item, eq(item.id, lootItem.itemSnapshotId))
      .where(and(scope, or(legend, eq(item.rarity, "HEROIC")))),
  );

  const latestNotable = database
    .with(rankedNotable)
    .select({
      member_id: rankedNotable.memberId,
      item_name: rankedNotable.itemName,
      rarity: rankedNotable.rarity,
      created_at: rankedNotable.createdAt,
    })
    .from(rankedNotable)
    .where(eq(rankedNotable.rank, 1));

  return { totals, latestNotable };
};
