import {
  OperationError,
  withAdapterSpan,
} from "@lootlog/instrumentation/operation";
import { and, eq, isNull } from "drizzle-orm";
import { Effect } from "effect";
import { organizationLootRecordTable } from "#src/database/drizzle/loot.schema";
import {
  PermissionDeniedError,
  ResourceConflictError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";

export type LootPersistenceFailure =
  | PermissionDeniedError
  | ResourceConflictError
  | ResourceNotFoundError
  | OperationError;

export type LootPersistenceEffect<A> = Effect.Effect<A, LootPersistenceFailure>;

export const protectLootPersistence = <A, E>(
  operation: string,
  effect: Effect.Effect<A, E>,
) =>
  effect.pipe(
    Effect.mapError((cause): LootPersistenceFailure =>
      cause instanceof PermissionDeniedError ||
      cause instanceof ResourceConflictError ||
      cause instanceof ResourceNotFoundError
        ? cause
        : new OperationError({ operation, cause }),
    ),
    withAdapterSpan(operation, "loots.drizzle"),
  );

export const activeLootRecordCondition = (guildId: string, lootId: number) =>
  and(
    eq(organizationLootRecordTable.guildId, guildId),
    eq(organizationLootRecordTable.lootId, lootId),
    isNull(organizationLootRecordTable.archivedAt),
  );
