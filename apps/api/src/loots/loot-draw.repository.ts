import { lootDrawAnnouncementOutboxTable } from "#src/database/drizzle/loot-draw-announcement-outbox.schema";
import { OperationError } from "@lootlog/instrumentation/operation";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { Clock, Effect } from "effect";
import type { ApiDatabase } from "#src/database/drizzle/database";
import {
  lootDrawTable,
  type LootDrawEntrantRecord,
  organizationLootRecordTable,
} from "#src/database/drizzle/loot.schema";
import { memberTable } from "#src/database/drizzle/organization.schema";
import {
  PermissionDeniedError,
  ResourceConflictError,
  ResourceNotFoundError,
} from "@lootlog/protocol/http/errors";
import type { LootDrawResponse } from "#src/contracts/loots/schemas";
import { ErrorKey } from "#src/loots/error-key";
import { findActiveGuildMember } from "#src/members/member-access-query";
import {
  activeLootRecordCondition,
  protectLootPersistence,
  type LootPersistenceEffect,
} from "#src/loots/loot-persistence-operation";

export interface LootDrawPersistence {
  readonly listDraws: (
    guildId: string,
    lootId: number,
  ) => LootPersistenceEffect<ReadonlyArray<LootDrawResponse>>;
  readonly createDraw: (options: {
    readonly discordId: string;
    readonly guildId: string;
    readonly lootId: number;
    readonly itemHid: string;
    readonly entrants: ReadonlyArray<LootDrawEntrantRecord>;
    readonly ticketOrder: ReadonlyArray<number>;
    readonly roll: number;
    readonly winnerIndex: number;
  }) => LootPersistenceEffect<LootDrawResponse>;
  readonly voidDraw: (options: {
    readonly discordId: string;
    readonly guildId: string;
    readonly lootId: number;
    readonly drawId: number;
    readonly reason: string;
  }) => LootPersistenceEffect<LootDrawResponse>;
}

export const makeLootDrawPersistence = (
  database: typeof ApiDatabase.Service,
): LootDrawPersistence => {
  const toMemberSummary = (member: typeof memberTable.$inferSelect) => ({
    id: member.id,
    name: member.name,
    avatar: member.avatar,
    userId: member.userId,
  });

  const projectDraws = (
    lootId: number,
    draws: ReadonlyArray<typeof lootDrawTable.$inferSelect>,
  ) =>
    Effect.gen(function* () {
      const memberIds = [
        ...new Set(
          draws.flatMap((draw) =>
            draw.voidedByMemberId === null
              ? [draw.createdByMemberId]
              : [draw.createdByMemberId, draw.voidedByMemberId],
          ),
        ),
      ];

      const members =
        memberIds.length === 0
          ? []
          : yield* database
              .select()
              .from(memberTable)
              .where(inArray(memberTable.id, memberIds));

      const membersById = new Map(
        members.map((member) => [member.id, toMemberSummary(member)]),
      );

      const memberOf = (id: number) => {
        const member = membersById.get(id);

        if (!member) {
          return Effect.fail(
            new OperationError({
              operation: "loots.draws.project.member",
              cause: "member-missing",
            }),
          );
        }

        return Effect.succeed(member);
      };

      return yield* Effect.forEach(draws, (draw) =>
        Effect.gen(function* () {
          const voided =
            draw.voidedAt !== null &&
            draw.voidedByMemberId !== null &&
            draw.voidReason !== null
              ? {
                  at: draw.voidedAt.toISOString(),
                  by: yield* memberOf(draw.voidedByMemberId),
                  reason: draw.voidReason,
                }
              : null;

          return {
            id: draw.id,
            lootId,
            itemHid: draw.itemHid,
            entrants: draw.entrants,
            ticketOrder: draw.ticketOrder,
            roll: draw.roll,
            winnerIndex: draw.winnerIndex,
            createdBy: yield* memberOf(draw.createdByMemberId),
            createdAt: draw.createdAt.toISOString(),
            voided,
          };
        }),
      );
    });

  return {
    listDraws: (guildId, lootId) =>
      protectLootPersistence(
        "loots.draws.list",
        Effect.gen(function* () {
          const rows = yield* database
            .select({ draw: lootDrawTable })
            .from(lootDrawTable)
            .innerJoin(
              organizationLootRecordTable,
              eq(
                organizationLootRecordTable.id,
                lootDrawTable.organizationLootRecordId,
              ),
            )
            .where(activeLootRecordCondition(guildId, lootId))
            .orderBy(desc(lootDrawTable.createdAt), desc(lootDrawTable.id));

          return yield* projectDraws(
            lootId,
            rows.map(({ draw }) => draw),
          );
        }),
      ),

    createDraw: (options) =>
      protectLootPersistence(
        "loots.draws.create.transaction",
        Effect.gen(function* () {
          const draw = yield* database.transaction((transaction) =>
            Effect.gen(function* () {
              const [record] = yield* transaction
                .select({ id: organizationLootRecordTable.id })
                .from(organizationLootRecordTable)
                .where(
                  activeLootRecordCondition(options.guildId, options.lootId),
                )
                .limit(1)
                .for("update");

              if (!record) return yield* new ResourceNotFoundError();

              const member = yield* findActiveGuildMember(
                transaction,
                options.discordId,
                options.guildId,
              );

              if (!member) {
                return yield* new PermissionDeniedError({
                  code: "MEMBER_NOT_FOUND",
                });
              }

              const [standing] = yield* transaction
                .select({ id: lootDrawTable.id })
                .from(lootDrawTable)
                .where(
                  and(
                    eq(lootDrawTable.organizationLootRecordId, record.id),
                    eq(lootDrawTable.itemHid, options.itemHid),
                    isNull(lootDrawTable.voidedAt),
                  ),
                )
                .limit(1);

              if (standing) {
                return yield* new ResourceConflictError({
                  code: ErrorKey.LOOT_DRAW_ALREADY_EXISTS,
                });
              }

              const [created] = yield* transaction
                .insert(lootDrawTable)
                .values({
                  organizationLootRecordId: record.id,
                  itemHid: options.itemHid,
                  entrants: [...options.entrants],
                  ticketOrder: [...options.ticketOrder],
                  roll: options.roll,
                  winnerIndex: options.winnerIndex,
                  createdByMemberId: member.id,
                  createdAt: new Date(yield* Clock.currentTimeMillis),
                })
                .returning();

              if (!created) {
                return yield* new OperationError({
                  operation: "loots.draws.create.insert",
                  cause: "insert-failed",
                });
              }

              yield* transaction
                .insert(lootDrawAnnouncementOutboxTable)
                .values({
                  guildId: options.guildId,
                  lootId: options.lootId,
                  drawId: created.id,
                  outcome: "DRAWN",
                });

              return created;
            }),
          );

          const [projected] = yield* projectDraws(options.lootId, [draw]);

          if (!projected) {
            return yield* new OperationError({
              operation: "loots.draws.create.projection",
              cause: "projection-missing",
            });
          }

          return projected;
        }),
      ),

    voidDraw: (options) =>
      protectLootPersistence(
        "loots.draws.void.transaction",
        Effect.gen(function* () {
          const draw = yield* database.transaction((transaction) =>
            Effect.gen(function* () {
              const [found] = yield* transaction
                .select({ draw: lootDrawTable })
                .from(lootDrawTable)
                .innerJoin(
                  organizationLootRecordTable,
                  eq(
                    organizationLootRecordTable.id,
                    lootDrawTable.organizationLootRecordId,
                  ),
                )
                .where(
                  and(
                    eq(lootDrawTable.id, options.drawId),
                    activeLootRecordCondition(options.guildId, options.lootId),
                  ),
                )
                .limit(1)
                .for("update", { of: lootDrawTable });

              if (!found) {
                return yield* new ResourceNotFoundError({
                  code: ErrorKey.LOOT_DRAW_NOT_FOUND,
                });
              }

              if (found.draw.voidedAt !== null) {
                return yield* new ResourceConflictError({
                  code: ErrorKey.LOOT_DRAW_ALREADY_VOIDED,
                });
              }

              const member = yield* findActiveGuildMember(
                transaction,
                options.discordId,
                options.guildId,
              );

              if (!member) {
                return yield* new PermissionDeniedError({
                  code: "MEMBER_NOT_FOUND",
                });
              }

              const [voided] = yield* transaction
                .update(lootDrawTable)
                .set({
                  voidedAt: new Date(yield* Clock.currentTimeMillis),
                  voidedByMemberId: member.id,
                  voidReason: options.reason,
                })
                .where(eq(lootDrawTable.id, found.draw.id))
                .returning();

              if (!voided) {
                return yield* new OperationError({
                  operation: "loots.draws.void.update",
                  cause: "update-failed",
                });
              }

              yield* transaction
                .insert(lootDrawAnnouncementOutboxTable)
                .values({
                  guildId: options.guildId,
                  lootId: options.lootId,
                  drawId: voided.id,
                  outcome: "VOIDED",
                });

              return voided;
            }),
          );

          const [projected] = yield* projectDraws(options.lootId, [draw]);

          if (!projected) {
            return yield* new OperationError({
              operation: "loots.draws.void.projection",
              cause: "projection-missing",
            });
          }

          return projected;
        }),
      ),
  };
};
