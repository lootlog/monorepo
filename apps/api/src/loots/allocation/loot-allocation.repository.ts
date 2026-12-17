import { adapterOperation } from "@lootlog/instrumentation/operation";
import {
  and,
  asc,
  eq,
  exists,
  gte,
  isNotNull,
  isNull,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { alias, QueryBuilder } from "drizzle-orm/pg-core";
import { activeGuildMemberJoin } from "#src/members/member-access-query";
import { hydrateMemberRoles } from "#src/members/member-role-hydration";
import {
  createAccessPolicy,
  memberCapabilities,
} from "@lootlog/domain/access-policy";
import { buildLootNpcVisibilityCondition } from "#src/loots/loot-visibility";
import {
  buildUserLootRecordCondition,
  loadUserLootScopes,
} from "#src/loots/query/user-loot-scopes";
import { apiKeyOrganizationFilter } from "#src/runtime/auth/organization-scope";
import { Capability } from "@lootlog/schema/permissions";
import { Effect } from "effect";
import { LootShareSourceEnum as LootShareSource } from "@lootlog/schema/loot";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  guildTable,
  memberTable,
} from "#src/database/drizzle/organization.schema";
import {
  itemSnapshotTable,
  lootItemTable,
  lootNpcTable,
  lootPlayerTable,
  lootSubmissionTable,
  lootTable,
  npcSnapshotTable,
  organizationLootRecordTable,
  playerSnapshotTable,
} from "#src/database/drizzle/loot.schema";
import type { LootShare } from "#src/loots/loot-response.schema";
import { operationalGuild } from "#src/guilds/organization-operational";

type AuthorizedLootOptions = {
  readonly actorDiscordId: string;
  readonly lootId: number;
  readonly submissionCutoff: Date;
};

const databaseSubmissionCutoff = (cutoff: Date) =>
  sql`CURRENT_TIMESTAMP - ${Date.now() - cutoff.getTime()} * INTERVAL '1 millisecond'`;

const query = new QueryBuilder();

const allocationRecord = alias(
  organizationLootRecordTable,
  "allocation_record",
);

const allocationSubmission = alias(
  lootSubmissionTable,
  "allocation_submission",
);

const allocationMember = alias(memberTable, "allocation_member");

const authorizedSubmissionExists = (
  options: AuthorizedLootOptions,
  visibleSource: SQL,
) =>
  exists(
    query
      .select({ id: allocationRecord.id })
      .from(allocationRecord)
      .innerJoin(
        allocationSubmission,
        eq(allocationSubmission.organizationLootRecordId, allocationRecord.id),
      )
      .innerJoin(
        allocationMember,
        eq(allocationMember.id, allocationSubmission.memberId),
      )
      .where(
        and(
          eq(allocationRecord.lootId, lootTable.id),
          isNull(allocationRecord.archivedAt),
          eq(allocationMember.userId, options.actorDiscordId),
          eq(allocationMember.active, true),
          isNotNull(allocationMember.globalUserId),
          visibleSource,
          gte(
            allocationSubmission.createdAt,
            databaseSubmissionCutoff(options.submissionCutoff),
          ),
        ),
      ),
  );

export const makeLootAllocationPersistence = (
  database: typeof ApiDatabase.Service,
) => {
  const writableOrganizations = (actorDiscordId: string) =>
    Effect.gen(function* () {
      const keyScope = yield* apiKeyOrganizationFilter(guildTable.id);

      const members = yield* database
        .select({ member: memberTable, ownerId: guildTable.ownerId })
        .from(memberTable)
        .innerJoin(guildTable, activeGuildMemberJoin(actorDiscordId))
        .where(and(operationalGuild, keyScope));

      const memberships = yield* hydrateMemberRoles(
        database,
        members.map(({ member, ownerId }) => ({ ...member, ownerId })),
      );

      return memberships.flatMap((member) => {
        const permissions = memberCapabilities({
          ownerId: member.ownerId,
          viewerId: actorDiscordId,
          roles: member.roles,
        });

        if (
          !createAccessPolicy({ capabilities: permissions }).allows(
            Capability.LOOTLOG_LOOTS_WRITE,
          )
        )
          return [];

        return [
          {
            guildId: member.guildId,
            visibility:
              buildLootNpcVisibilityCondition(
                allocationRecord.npcVisibility,
                permissions,
                member.roles,
              ) ?? sql`true`,
          },
        ];
      });
    });

  const allocationAuthorization = (options: AuthorizedLootOptions) =>
    Effect.gen(function* () {
      const organizations = yield* writableOrganizations(
        options.actorDiscordId,
      );

      return authorizedSubmissionExists(
        options,
        or(
          ...organizations.map(({ guildId, visibility }) =>
            and(eq(allocationRecord.guildId, guildId), visibility),
          ),
        ) ?? sql`false`,
      );
    });

  const protect = adapterOperation("loot-allocation.drizzle");

  const findAuthorizedLoot = (options: AuthorizedLootOptions) =>
    protect(
      "loot-allocation.find-authorized",
      Effect.gen(function* () {
        const authorized = yield* allocationAuthorization(options);

        const [loot] = yield* database
          .select()
          .from(lootTable)
          .where(and(eq(lootTable.id, options.lootId), authorized))
          .limit(1);

        if (!loot) return null;

        const [items, players, npcs, records] = yield* Effect.all(
          [
            database
              .select({
                lootItem: lootItemTable,
                itemSnapshot: itemSnapshotTable,
              })
              .from(lootItemTable)
              .innerJoin(
                itemSnapshotTable,
                eq(itemSnapshotTable.id, lootItemTable.itemSnapshotId),
              )
              .where(eq(lootItemTable.lootId, loot.id)),
            database
              .select({
                lvl: lootPlayerTable.lvl,
                playerSnapshot: {
                  accountId: playerSnapshotTable.accountId,
                  characterId: playerSnapshotTable.characterId,
                  name: playerSnapshotTable.name,
                  prof: playerSnapshotTable.prof,
                  icon: playerSnapshotTable.icon,
                },
              })
              .from(lootPlayerTable)
              .innerJoin(
                playerSnapshotTable,
                eq(playerSnapshotTable.id, lootPlayerTable.playerSnapshotId),
              )
              .where(eq(lootPlayerTable.lootId, loot.id)),
            database
              .select({ lootNpc: lootNpcTable, npcSnapshot: npcSnapshotTable })
              .from(lootNpcTable)
              .innerJoin(
                npcSnapshotTable,
                eq(npcSnapshotTable.id, lootNpcTable.npcSnapshotId),
              )
              .where(eq(lootNpcTable.lootId, loot.id))
              .orderBy(asc(lootNpcTable.id)),
            database
              .select({ guildId: organizationLootRecordTable.guildId })
              .from(organizationLootRecordTable)
              .where(
                and(
                  eq(organizationLootRecordTable.lootId, loot.id),
                  isNull(organizationLootRecordTable.archivedAt),
                ),
              ),
          ] as const,
          { concurrency: "unbounded" },
        );

        return {
          ...loot,
          lootItems: items.map(({ lootItem, itemSnapshot }) => ({
            ...lootItem,
            itemSnapshot,
          })),
          lootPlayers: players,
          lootNpcs: npcs.map(({ lootNpc, npcSnapshot }) => ({
            ...lootNpc,
            npcSnapshot,
          })),
          organizationLootRecords: records,
        };
      }),
    );

  const compareAndSetChatAllocation = (
    options: AuthorizedLootOptions & { readonly lootShare: LootShare },
  ) =>
    protect(
      "loot-allocation.compare-and-set",
      Effect.gen(function* () {
        const authorized = yield* allocationAuthorization(options);

        return yield* database
          .update(lootTable)
          .set({
            lootShare: options.lootShare,
            lootShareSource: LootShareSource.CHAT_MESSAGE,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(lootTable.id, options.lootId),
              authorized,
              ne(lootTable.lootShareSource, LootShareSource.CHAT_MESSAGE),
            ),
          )
          .returning({ id: lootTable.id })
          .pipe(Effect.map((rows) => rows.length > 0));
      }),
    );

  const findAuthorizedAllocationState = (options: AuthorizedLootOptions) =>
    protect(
      "loot-allocation.find-state",
      Effect.gen(function* () {
        const authorized = yield* allocationAuthorization(options);

        return yield* database
          .select({
            lootShare: lootTable.lootShare,
            lootShareSource: lootTable.lootShareSource,
          })
          .from(lootTable)
          .where(and(eq(lootTable.id, options.lootId), authorized))
          .limit(1)
          .pipe(Effect.map((rows) => rows[0] ?? null));
      }),
    );

  const isLootVisible = (options: {
    readonly actorDiscordId: string;
    readonly lootId: number;
  }) =>
    protect(
      "loot-allocation.is-visible",
      Effect.gen(function* () {
        const scopes = yield* loadUserLootScopes(
          database,
          options.actorDiscordId,
        );

        const rows = yield* database
          .select({ id: organizationLootRecordTable.id })
          .from(organizationLootRecordTable)
          .where(
            and(
              eq(organizationLootRecordTable.lootId, options.lootId),
              isNull(organizationLootRecordTable.archivedAt),
              buildUserLootRecordCondition(scopes, options.actorDiscordId),
            ),
          )
          .limit(1);

        return rows.length > 0;
      }),
    );

  return {
    isLootVisible,
    findAuthorizedLoot,
    compareAndSetChatAllocation,
    findAuthorizedAllocationState,
  } as const;
};

export type LootAllocationPersistence = ReturnType<
  typeof makeLootAllocationPersistence
>;
