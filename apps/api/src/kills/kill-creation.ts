import { adapterOperation } from "@lootlog/instrumentation/operation";
import { sql } from "drizzle-orm";
import { memberTable } from "#src/database/drizzle/organization.schema";
import { characterCatchingGuildsQuery } from "#src/members/character-catching-guilds";
import {
  ForwardAuthIdentity,
  requestApiKeyAccess,
} from "#src/runtime/auth/forward-auth-identity";
import {
  accessibleGuildsQuery,
  activeGuildMemberJoin,
} from "#src/members/member-access-query";
import { Clock, Effect, Option, Result } from "effect";
import { normalizeNpcIcon } from "@lootlog/domain/npc-icon";
import { getNpcType, isDropSourceBossType } from "@lootlog/domain/npc-type";
import { getKillLootRolls } from "@lootlog/domain/loot-rolls";
import { NpcTypeEnum as NpcType } from "@lootlog/schema/npc-type";
import { Capability } from "@lootlog/schema/permissions";
import type { ApiDatabase } from "#src/database/drizzle/database";
import type { RedisService } from "#src/redis/redis.service";
import { getKillNpcId } from "@lootlog/domain/npc-identity";
import type { CreateKillRequest } from "#src/contracts/kills/schemas";
import {
  buildBossKillDedupKey,
  buildGuildKillDedupKey,
  buildMemberKillDedupKey,
  buildUserKillDedupKey,
} from "./kill-dedup-key.js";
import { getKillStatsBucketStart } from "./kill-stats-period.js";
import {
  incrementGuilds,
  incrementMembers,
  incrementUser,
  type KillInput,
  type KillWrite,
  recordBossKill,
} from "./kill-creation.writes.js";

const DEDUP_TTL_SECONDS = 30;

export interface KillCreationCache {
  readonly invalidateScopes: RedisService["invalidateScopes"];
  readonly deleteIfValue: RedisService["deleteIfValue"];
  readonly setNx: (
    key: string,
    value: string,
    ttlSeconds: number,
  ) => Effect.Effect<boolean, unknown>;
  readonly setNxGet: (
    key: string,
    value: string,
    ttlSeconds: number,
  ) => Effect.Effect<string | null, unknown>;
}

export interface MemberKillFollowUp {
  readonly enqueue: (
    kill: KillInput & { readonly guildId: string; readonly memberId: number },
  ) => KillWrite;
  readonly committed: Effect.Effect<void>;
}

export const makeKillCreation = (
  database: typeof ApiDatabase.Service,
  cache: KillCreationCache,
  publishActivity: (
    input: KillInput & { readonly guildId: string },
  ) => Effect.Effect<void> = () => Effect.void,
  publishPersonalStatsChanged: (userId: string) => Effect.Effect<void> = () =>
    Effect.void,
  memberKillFollowUp: MemberKillFollowUp = {
    enqueue: () => () => [],
    committed: Effect.void,
  },
) => {
  const protect = adapterOperation("kills.drizzle");

  const invalidate = (scope: string) =>
    cache.invalidateScopes(scope).pipe(
      Effect.catch((error) =>
        Effect.logWarning("Failed to invalidate kill stats cache", {
          error,
          scope,
        }),
      ),
    );

  interface Claim {
    readonly key: string;
    readonly token: string;
  }

  const release = ({ key, token }: Claim) =>
    cache.deleteIfValue(key, token).pipe(
      Effect.catch((error) =>
        Effect.logWarning("Failed to release kill dedup claim", {
          error,
          key,
        }),
      ),
    );

  return Effect.fn("createKill")(function* (
    discordId: string,
    data: CreateKillRequest,
  ) {
    const npcType = getNpcType(NpcType, {
      wt: data.npc.wt,
      prof: data.npc.prof,
      icon: data.npc.icon,
      isHeroFromEvent: data.npc.isHeroFromEvent,
    });

    const npcId = getKillNpcId(data.npc, npcType);
    const killedAt = new Date(yield* Clock.currentTimeMillis);
    const periodStart = getKillStatsBucketStart(killedAt);

    const input: KillInput = {
      userId: discordId,
      world: data.world,
      npcId,
      npcName: data.npc.name,
      npcType,
      npcLvl: data.npc.lvl,
      npcProf: data.npc.prof ?? null,
      npcIcon:
        data.npc.icon === undefined ? null : normalizeNpcIcon(data.npc.icon),
      lastKilledAt: killedAt,
      lootRolls: data.party
        ? getKillLootRolls({ npcType, world: data.world, party: data.party })
        : null,
    };

    const apiKey = yield* requestApiKeyAccess;

    const claims: Claim[] = [];

    const claim = Effect.fnUntraced(function* (key: string, operation: string) {
      const token = crypto.randomUUID();

      const acquired = yield* protect(
        operation,
        cache.setNx(key, token, DEDUP_TTL_SECONDS),
      );

      if (acquired) claims.push({ key, token });

      return acquired;
    }, Effect.uninterruptible);

    const releaseAll = Effect.forEach(claims, release, {
      concurrency: "unbounded",
      discard: true,
    });

    const writeKill = Effect.gen(function* () {
      const claimPersonal =
        !apiKey || apiKey.personalData
          ? claim(buildUserKillDedupKey(discordId, input), "kills.dedup.user")
          : Effect.succeed(false);

      const readTargets = Effect.gen(function* () {
        const accessible = (yield* accessibleGuildsQuery(database, discordId, [
          Capability.LOOTLOG_LOOTS_WRITE,
        ])).as("accessible");

        const settings = characterCatchingGuildsQuery(
          database,
          discordId,
          data,
        ).as("settings");

        return yield* protect(
          "kills.create.scope",
          database
            .select({ guildId: memberTable.guildId, memberId: memberTable.id })
            .from(accessible)
            .innerJoin(
              memberTable,
              activeGuildMemberJoin(discordId, accessible.guild.id),
            )
            .innerJoin(
              settings,
              sql`${accessible.guild.id} = any(${settings.catchingGuildIds})`,
            )
            .orderBy(memberTable.guildId),
        );
      });

      const [personalResult, targetsResult] = yield* Effect.all(
        [claimPersonal, readTargets],
        { concurrency: "unbounded", mode: "result" },
      );

      const personalClaim = yield* Effect.fromResult(personalResult);
      const members = yield* Effect.fromResult(targetsResult);

      const results = yield* Effect.all(
        members.map(({ guildId, memberId }) =>
          Effect.gen(function* () {
            const memberClaim = yield* claim(
              buildMemberKillDedupKey(guildId, memberId, input),
              "kills.dedup.member",
            );

            if (!memberClaim) return null;

            const countsGuild = yield* claim(
              buildGuildKillDedupKey(guildId, input),
              "kills.dedup.guild",
            );

            return { guildId, memberId, countsGuild };
          }),
        ),
        { concurrency: "unbounded", mode: "result" },
      );

      const targets = (yield* Effect.fromResult(Result.all(results))).filter(
        (target) => target !== null,
      );

      if (!personalClaim && targets.length === 0)
        return { deduplicated: true, updated: 0 };

      const counted = targets
        .filter(({ countsGuild }) => countsGuild)
        .map(({ guildId }) => guildId);

      const bossKilledAt =
        isDropSourceBossType(npcType) && counted.length > 0
          ? yield* protect(
              "kills.dedup.boss",
              cache.setNxGet(
                buildBossKillDedupKey(input),
                killedAt.toISOString(),
                DEDUP_TTL_SECONDS,
              ),
            ).pipe(
              Effect.map((first) =>
                first === null ? killedAt : new Date(first),
              ),
            )
          : null;

      const writes: KillWrite[] = [];

      if (personalClaim) writes.push(incrementUser(input, data, periodStart));

      if (targets.length)
        writes.push(incrementMembers(input, targets, periodStart));

      if (counted.length)
        writes.push(incrementGuilds(input, counted, periodStart));

      for (const { guildId, memberId } of targets)
        writes.push(
          memberKillFollowUp.enqueue({ ...input, guildId, memberId }),
        );

      if (bossKilledAt)
        for (const guildId of counted)
          writes.push(recordBossKill({ ...input, guildId }, bossKilledAt));

      yield* protect(
        "kills.create.write",
        database.transaction((transaction) =>
          Effect.all(
            writes.flatMap((write) => write(transaction)),
            { discard: true },
          ),
        ),
      ).pipe(
        Effect.map(() => {
          claims.length = 0;
        }),
        Effect.uninterruptible,
      );

      if (personalClaim) {
        yield* invalidate(`kill-stats:user:${discordId}`);
        const identity = yield* Effect.serviceOption(ForwardAuthIdentity);

        if (Option.isSome(identity))
          yield* publishPersonalStatsChanged(identity.value.userId).pipe(
            Effect.forkDetach,
          );
      }

      yield* Effect.forEach(
        counted,
        (guildId) =>
          publishActivity({ ...input, guildId }).pipe(Effect.forkDetach),
        { discard: true },
      );
      yield* memberKillFollowUp.committed;

      return { updated: targets.length };
    });

    return yield* writeKill.pipe(Effect.onError(() => releaseAll));
  });
};
