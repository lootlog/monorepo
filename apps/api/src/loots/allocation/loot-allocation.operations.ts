import {
  OperationError,
  withAdapterSpan,
} from "@lootlog/instrumentation/operation";
import {
  playerSearchId,
  type CanonicalRabbitEvent,
} from "@lootlog/protocol/rabbit/events";
import { getLootListCacheScope } from "#src/shared/cache";
import { Clock, Effect, Schema } from "effect";
import type { RedisService } from "#src/redis/redis.service";
import { LootShareSourceEnum as LootShareSource } from "@lootlog/schema/loot";
import { stableJsonStringify } from "@lootlog/schema/stable-json";
import type { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import {
  matchLootShareItems,
  matchLootShares,
} from "#src/loots/loot-share-message";
import { ErrorKey } from "#src/loots/error-key";
import {
  ApplicationError,
  InvalidRequestError,
  ResourceConflictError,
  PermissionDeniedError,
  DependencyUnavailableError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";
import type { LootShare } from "#src/loots/loot-response.schema";
import type { LootAllocationPersistence } from "#src/loots/allocation/loot-allocation.repository";

const SUBMISSION_WINDOW_MS = 10 * 60 * 1000;

export type LootAllocationCache = Pick<RedisService, "invalidateScopes">;

export interface LootAllocationPublisher {
  readonly publish: (
    event: CanonicalRabbitEvent<
      typeof RabbitRoutingKey.GUILDS_LOOTS_SHARE_UPDATE
    >,
  ) => Effect.Effect<void, unknown>;
}

const parseChatAllocation = (message: string) => {
  const allocation: Record<string, string[]> = {};

  for (const { player, items: itemList } of matchLootShares(message)) {
    const nickname = player.trim();

    for (const { hid } of matchLootShareItems(itemList)) {
      const items = allocation[nickname];

      if (items) items.push(hid);
      else allocation[nickname] = [hid];
    }
  }

  return allocation;
};

const resolveChatAllocation = (
  parsed: Record<string, string[]>,
  players: ReadonlyArray<{
    readonly characterId: number;
    readonly accountId: number;
    readonly name: string;
  }>,
  items: ReadonlyArray<{ readonly hid: string }>,
): LootShare => {
  const allocation: LootShare = {};

  for (const [nickname, hids] of Object.entries(parsed)) {
    const player = players.find((candidate) => candidate.name === nickname);

    if (!player) continue;

    const itemIds = hids.filter((hid) =>
      items.some((item) => item.hid === hid),
    );

    if (itemIds.length > 0)
      allocation[playerSearchId(player.characterId, player.accountId)] =
        itemIds;
  }

  return allocation;
};

export const makeLootAllocationOperations = (options: {
  readonly persistence: LootAllocationPersistence;
  readonly cache: LootAllocationCache;
  readonly publisher: LootAllocationPublisher;
}) => {
  const protect = <A, E>(operation: string, effect: Effect.Effect<A, E>) =>
    effect.pipe(
      Effect.mapError((cause) =>
        Schema.is(ApplicationError)(cause)
          ? cause
          : new OperationError({ operation, cause }),
      ),
      withAdapterSpan(operation, "loot-allocation"),
    );

  const assertMatching = <Persisted>(
    lootId: number,
    persisted: Persisted,
    submitted: LootShare,
  ) => {
    const persistedValue = stableJsonStringify(persisted);
    const submittedValue = stableJsonStringify(submitted);

    if (persistedValue === submittedValue) return Effect.void;

    return Effect.logWarning("Conflicting chat loot share rejected", {
      lootId,
      persistedHash: new Bun.CryptoHasher("sha256")
        .update(persistedValue)
        .digest("hex"),
      submittedHash: new Bun.CryptoHasher("sha256")
        .update(submittedValue)
        .digest("hex"),
    }).pipe(
      Effect.andThen(
        Effect.fail(new ResourceConflictError("Conflicting loot share")),
      ),
    );
  };

  const deniedOrHidden = (input: {
    readonly actorDiscordId: string;
    readonly lootId: number;
  }) =>
    options.persistence
      .isLootVisible(input)
      .pipe(
        Effect.flatMap((visible) =>
          Effect.fail(
            visible
              ? new PermissionDeniedError({ code: ErrorKey.CANT_UPDATE_LOOT })
              : new ResourceNotFoundError(),
          ),
        ),
      );

  const confirmFromChat = (input: {
    readonly actorDiscordId: string;
    readonly lootId: number;
    readonly message: string;
  }) =>
    protect(
      "loot-allocation.confirm-from-chat",
      Effect.gen(function* () {
        const submissionCutoff = new Date(
          (yield* Clock.currentTimeMillis) - SUBMISSION_WINDOW_MS,
        );

        const authorized = yield* options.persistence.findAuthorizedLoot({
          actorDiscordId: input.actorDiscordId,
          lootId: input.lootId,
          submissionCutoff,
        });

        if (!authorized) return yield* deniedOrHidden(input);

        const parsed = parseChatAllocation(input.message);

        if (Object.keys(parsed).length === 0) {
          return yield* new InvalidRequestError({
            code: ErrorKey.MISSING_LOOT_SHARE,
          });
        }

        const allocation = resolveChatAllocation(
          parsed,
          authorized.lootPlayers,
          authorized.lootItems,
        );

        const sharedItemsCount = new Set(Object.values(allocation).flat()).size;

        if (sharedItemsCount === 0) {
          yield* Effect.logInfo({
            message: "Chat loot share matched no loot items; allocation kept",
            lootId: input.lootId,
            totalItemsCount: authorized.lootItems.length,
          });

          return {};
        }

        if (authorized.lootShareSource === LootShareSource.CHAT_MESSAGE) {
          yield* assertMatching(input.lootId, authorized.lootShare, allocation);

          return allocation;
        }

        if (sharedItemsCount < authorized.lootItems.length) {
          yield* Effect.logInfo({
            message: "Chat loot share covers part of the loot items",
            lootId: input.lootId,
            sharedItemsCount,
            totalItemsCount: authorized.lootItems.length,
          });
        }

        const updated = yield* options.persistence.compareAndSetChatAllocation({
          actorDiscordId: input.actorDiscordId,
          lootId: input.lootId,
          submissionCutoff,
          lootShare: allocation,
        });

        if (!updated) {
          const state =
            yield* options.persistence.findAuthorizedAllocationState({
              actorDiscordId: input.actorDiscordId,
              lootId: input.lootId,
              submissionCutoff,
            });

          if (!state) return yield* deniedOrHidden(input);

          if (state.lootShareSource !== LootShareSource.CHAT_MESSAGE) {
            return yield* new DependencyUnavailableError(
              "Failed to persist loot share",
            );
          }

          yield* assertMatching(input.lootId, state.lootShare, allocation);

          return allocation;
        }

        const organizationIds = [
          ...new Set(
            authorized.organizationLootRecords.map((record) => record.guildId),
          ),
        ];

        yield* Effect.forEach(
          organizationIds,
          (guildId) =>
            options.cache.invalidateScopes(getLootListCacheScope(guildId)).pipe(
              Effect.catch((error) =>
                Effect.logWarning("Failed to invalidate loots list cache", {
                  error,
                  guildId,
                }),
              ),
            ),
          { concurrency: "unbounded", discard: true },
        );
        yield* Effect.forEach(
          organizationIds,
          (guildId) =>
            options.publisher.publish({
              version: 2,
              guildId,
              lootId: input.lootId,
              lootShare: allocation,
              npcs: authorized.lootNpcs,
            }),
          { concurrency: "unbounded", discard: true },
        );

        return allocation;
      }),
    );

  return { confirmFromChat } as const;
};

export type LootAllocationOperations = ReturnType<
  typeof makeLootAllocationOperations
>;
