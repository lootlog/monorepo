import { makeJsonCodec } from "@lootlog/database/redis-cache-fill";
import {
  hydrateDisplayRoles,
  hydrateSummaryRoles,
  hydrateMemberRoles,
} from "./member-role-hydration.js";
import { and, arrayContains, asc, desc, eq, isNotNull, or } from "drizzle-orm";
import {
  activeGuildMemberJoin,
  selectGuildIdsGrantingPermissions,
} from "./member-access-query.js";
import { Effect, Layer, type Schema } from "effect";
import type { RedisService } from "#src/redis/redis.service";
import { Capability } from "@lootlog/schema/permissions";
import { getMemberDisplayRole } from "@lootlog/domain/member-display-role";
import { ApiDatabase } from "#src/database/drizzle/database";
import {
  guildTable,
  memberRefreshJobTable,
  memberTable,
} from "#src/database/drizzle/organization.schema";
import { playerSnapshotTable } from "#src/database/drizzle/loot.schema";
import { userCharactersLootlogSettingsTable } from "#src/database/drizzle/user.schema";
import { ApiRuntimeConfig } from "#src/runtime/infrastructure/api-runtime-config";
import { getAdminBulkRefreshRateLimit } from "./member-cache.js";
import { ErrorKey } from "./error-key.js";
import {
  getMemberReadCacheScope,
  getUserLootlogConfigCacheScope,
  getGuildMemberReferencesCacheKey,
  getGuildMembersSummaryCacheKey,
  getMemberLootlogConfigSummaryCacheKey,
} from "#src/shared/cache";
import { getDiscordServerBannerUrl } from "@lootlog/domain/discord-avatar";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import {
  MemberReadData,
  MemberRefreshJobData,
  membersOperation,
} from "./members-data.js";
import {
  MemberReferencesResponse,
  MemberSummariesResponse,
  MemberLootlogConfigSummaryResponse,
} from "#src/contracts/members/schemas";
import { operationalGuild } from "#src/guilds/organization-operational";

export type MemberReadCache = Pick<RedisService, "getOrSetJson">;

const snapshotKey = (accountId: number, characterId: number) =>
  `${accountId}:${characterId}`;

const parseCharacterRef = (accountId: string, characterId: string) => {
  const parsedAccountId = Number(accountId);
  const parsedCharacterId = Number(characterId);

  return Number.isInteger(parsedAccountId) &&
    Number.isInteger(parsedCharacterId) &&
    parsedAccountId > 0 &&
    parsedCharacterId > 0
    ? { accountId: parsedAccountId, characterId: parsedCharacterId }
    : null;
};

export const makeMemberReadDataLayer = (cache: MemberReadCache) =>
  Layer.effect(
    MemberReadData,
    Effect.map(ApiDatabase, (database) => {
      const membersWhere = (guildId: string, includeInactive: boolean) =>
        and(
          eq(memberTable.guildId, guildId),
          isNotNull(memberTable.globalUserId),
          includeInactive ? undefined : eq(memberTable.active, true),
        );

      const membersQuery = (guildId: string, includeInactive: boolean) =>
        database
          .select()
          .from(memberTable)
          .where(membersWhere(guildId, includeInactive))
          .orderBy(asc(memberTable.name));

      const cached = <S extends Schema.ConstraintDecoder<unknown>>(
        key: string,
        scopes: readonly string[],
        ttl: number,
        schema: S,
        load: Effect.Effect<S["Type"], unknown>,
      ) =>
        cache.getOrSetJson({
          key,
          scopes,
          ttlSeconds: ttl,
          codec: makeJsonCodec(schema),
          factory: load,
        });

      return MemberReadData.of({
        getGuildMembers: (guildId, includeInactive) =>
          membersOperation(
            membersQuery(guildId, includeInactive).pipe(
              Effect.flatMap((members) =>
                hydrateMemberRoles(database, members),
              ),
            ),
          ),
        getGuildMemberReferences: (guildId, includeInactive) =>
          membersOperation(
            cached(
              getGuildMemberReferencesCacheKey(guildId, includeInactive),
              [getMemberReadCacheScope(guildId)],
              30,
              MemberReferencesResponse,
              membersQuery(guildId, includeInactive).pipe(
                Effect.flatMap((members) =>
                  hydrateDisplayRoles(database, members),
                ),
                Effect.map((members) =>
                  members.map((member) => ({
                    id: member.id,
                    userId: member.userId,
                    globalUserId: member.globalUserId,
                    name: member.name,
                    displayName: member.discordDisplayName,
                    username: member.username,
                    avatar: member.avatar,
                    globalAvatar: member.globalAvatar,
                    bannerUrl: member.banner
                      ? getDiscordServerBannerUrl(
                          guildId,
                          member.userId,
                          member.banner,
                        )
                      : null,
                    active: member.active,
                    color: getMemberDisplayRole(member.roles)?.color ?? null,
                    roles: member.roles.map(({ id, name, color }) => ({
                      id,
                      name,
                      color,
                    })),
                    joinedAt: member.joinedAt?.toISOString() ?? null,
                  })),
                ),
              ),
            ),
          ),
        getGuildMembersSummary: (guildId) =>
          membersOperation(
            cached(
              getGuildMembersSummaryCacheKey(guildId),
              [getMemberReadCacheScope(guildId)],
              30,
              MemberSummariesResponse,
              Effect.gen(function* () {
                const rows = yield* database
                  .select({
                    id: memberTable.id,
                    userId: memberTable.userId,
                    name: memberTable.name,
                    avatar: memberTable.avatar,
                    ownerId: guildTable.ownerId,
                  })
                  .from(memberTable)
                  .innerJoin(guildTable, eq(memberTable.guildId, guildTable.id))
                  .where(and(membersWhere(guildId, false), operationalGuild))
                  .orderBy(asc(memberTable.name));

                const members = yield* hydrateSummaryRoles(database, rows);

                return members
                  .filter(
                    (member) =>
                      member.userId === member.ownerId ||
                      member.roles.some((role) => role.grantsAccess),
                  )
                  .map(({ id, userId, name, avatar, roles }) => ({
                    id,
                    userId,
                    name,
                    avatar,
                    color: getMemberDisplayRole(roles)?.color ?? null,
                  }));
              }),
            ),
          ),
        getLootlogConfigSummary: (guildId, discordId) =>
          membersOperation(
            cached(
              getMemberLootlogConfigSummaryCacheKey(guildId, discordId),
              [
                getMemberReadCacheScope(guildId),
                getUserLootlogConfigCacheScope(discordId),
              ],
              60,
              MemberLootlogConfigSummaryResponse,
              Effect.gen(function* () {
                const members = yield* database
                  .select({ member: memberTable, ownerId: guildTable.ownerId })
                  .from(memberTable)
                  .innerJoin(guildTable, eq(guildTable.id, memberTable.guildId))
                  .where(activeGuildMemberJoin(discordId, guildId))
                  .limit(1);

                const [found] = members;

                if (!found) {
                  return yield* new ResourceNotFoundError("Member not found");
                }

                const { member, ownerId } = found;

                const [granted, configs] = yield* Effect.all(
                  [
                    selectGuildIdsGrantingPermissions(
                      database,
                      [discordId],
                      [{ id: guildId, ownerId }],
                      [Capability.LOOTLOG_LOOTS_WRITE],
                    ),
                    database
                      .select()
                      .from(userCharactersLootlogSettingsTable)
                      .where(
                        and(
                          eq(
                            userCharactersLootlogSettingsTable.userId,
                            discordId,
                          ),
                          arrayContains(
                            userCharactersLootlogSettingsTable.catchingGuildIds,
                            [guildId],
                          ),
                        ),
                      )
                      .orderBy(
                        asc(userCharactersLootlogSettingsTable.accountId),
                        asc(userCharactersLootlogSettingsTable.characterId),
                      ),
                  ],
                  { concurrency: "unbounded" },
                );

                const catchesForGuild =
                  granted.get(discordId)?.has(guildId) ?? false;

                const references = [
                  ...new Map(
                    configs
                      .map(({ accountId, characterId }) =>
                        parseCharacterRef(accountId, characterId),
                      )
                      .filter(
                        (
                          reference,
                        ): reference is {
                          accountId: number;
                          characterId: number;
                        } => reference !== null,
                      )
                      .map((reference) => [
                        snapshotKey(reference.accountId, reference.characterId),
                        reference,
                      ]),
                  ).values(),
                ];

                const snapshots =
                  references.length === 0
                    ? []
                    : yield* database
                        .select({
                          accountId: playerSnapshotTable.accountId,
                          characterId: playerSnapshotTable.characterId,
                          name: playerSnapshotTable.name,
                          world: playerSnapshotTable.world,
                          icon: playerSnapshotTable.icon,
                        })
                        .from(playerSnapshotTable)
                        .where(
                          or(
                            ...references.map((reference) =>
                              and(
                                eq(
                                  playerSnapshotTable.accountId,
                                  reference.accountId,
                                ),
                                eq(
                                  playerSnapshotTable.characterId,
                                  reference.characterId,
                                ),
                              ),
                            ),
                          ),
                        )
                        .orderBy(desc(playerSnapshotTable.createdAt));

                const latest = new Map<string, (typeof snapshots)[number]>();

                for (const snapshot of snapshots) {
                  const key = snapshotKey(
                    snapshot.accountId,
                    snapshot.characterId,
                  );

                  if (!latest.has(key)) latest.set(key, snapshot);
                }

                const characters = configs.map((config) => {
                  const reference = parseCharacterRef(
                    config.accountId,
                    config.characterId,
                  );

                  const snapshot = reference
                    ? latest.get(
                        snapshotKey(reference.accountId, reference.characterId),
                      )
                    : undefined;

                  return {
                    accountId: config.accountId,
                    characterId: config.characterId,
                    enabledForGuild: catchesForGuild,
                    characterName: snapshot?.name ?? null,
                    world: snapshot?.world ?? null,
                    icon: snapshot?.icon ?? null,
                    metadataStatus: reference
                      ? snapshot
                        ? ("resolved" as const)
                        : ("missing_snapshot" as const)
                      : ("invalid_character_ref" as const),
                  };
                });

                return {
                  memberUserId: member.userId,
                  guildId,
                  isActive: member.active,
                  configuredCharacterCount: characters.length,
                  enabledCharacterCount: characters.filter(
                    ({ enabledForGuild }) => enabledForGuild,
                  ).length,
                  characters,
                };
              }),
            ),
          ),
      });
    }),
  );

export const MemberRefreshJobDataLive = Layer.effect(
  MemberRefreshJobData,
  Effect.gen(function* () {
    const database = yield* ApiDatabase;
    const config = yield* ApiRuntimeConfig;

    const withCooldown = (job: typeof memberRefreshJobTable.$inferSelect) => ({
      ...job,
      nextAvailableAt: new Date(
        job.createdAt.getTime() +
          getAdminBulkRefreshRateLimit(config.environment),
      ),
    });

    return MemberRefreshJobData.of({
      getLatestRefreshJob: (guildId) =>
        membersOperation(
          database
            .select()
            .from(memberRefreshJobTable)
            .where(eq(memberRefreshJobTable.guildId, guildId))
            .orderBy(desc(memberRefreshJobTable.createdAt))
            .limit(1)
            .pipe(
              Effect.map((rows) => (rows[0] ? withCooldown(rows[0]) : null)),
            ),
        ),
      getRefreshJobStatus: (guildId, jobId) =>
        membersOperation(
          Effect.gen(function* () {
            const rows = yield* database
              .select()
              .from(memberRefreshJobTable)
              .where(
                and(
                  eq(memberRefreshJobTable.id, jobId),
                  eq(memberRefreshJobTable.guildId, guildId),
                ),
              )
              .limit(1);

            const job = rows[0];

            return job
              ? withCooldown(job)
              : yield* new ResourceNotFoundError({
                  code: ErrorKey.REFRESH_JOB_NOT_FOUND,
                });
          }),
        ),
    });
  }),
);
