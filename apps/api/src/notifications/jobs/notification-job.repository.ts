import { NOTIFICATION_DELIVERY_ATTEMPTS } from "./dispatch-queue.js";
import {
  OperationError,
  withAdapterSpan,
} from "@lootlog/instrumentation/operation";
import { pick } from "es-toolkit";
import { readNotificationRuleTargets } from "#src/notifications/targets/notification-target.repository";
import {
  and,
  asc,
  desc,
  eq,
  getColumns,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  notExists,
  or,
  sql,
} from "drizzle-orm";
import { Clock, Effect } from "effect";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import {
  notificationJobTable,
  notificationRuleTable,
  notificationTargetTable,
} from "#src/database/drizzle/notification.schema";
import { timerTable } from "#src/database/drizzle/timer.schema";
import type { JsonValue } from "#src/database/json";
import type {
  NotificationJobStatus,
  NotificationOwnerType,
} from "@lootlog/schema/notifications";

export type NotificationStoredJob = Omit<
  typeof notificationJobTable.$inferSelect,
  "payloadSnapshot"
> & { readonly payloadSnapshot: JsonValue };

export type NotificationStoredRule = Omit<
  typeof notificationRuleTable.$inferSelect,
  "filters"
> & { readonly filters: JsonValue | null };

export type NotificationStoredTarget = Omit<
  typeof notificationTargetTable.$inferSelect,
  "metadata"
> & { readonly metadata: JsonValue | null };

export type NotificationRuleWithTargets = NotificationStoredRule & {
  readonly targets: Array<{
    readonly ruleId: number;
    readonly targetId: number;
    readonly createdAt: Date;
    readonly target: NotificationStoredTarget;
  }>;
};

export type NotificationDeliveryUpdate = {
  readonly jobId: string;
  readonly targetId: number;
  readonly job: Partial<typeof notificationJobTable.$inferInsert>;
  readonly target: Partial<typeof notificationTargetTable.$inferInsert>;
  readonly attempt: number;
};

const eligibleJobForAttempt = (
  jobId: string,
  retrying: boolean,
  expectedAttempt?: number,
) =>
  and(
    eq(notificationJobTable.id, jobId),
    expectedAttempt === undefined
      ? undefined
      : eq(notificationJobTable.attemptCount, expectedAttempt),
    isNull(notificationJobTable.discordSendStartedAt),
    inArray(
      notificationJobTable.status,
      retrying ? ["PENDING", "BLOCKED", "PROCESSING"] : ["PENDING", "BLOCKED"],
    ),
  );

export const makeNotificationJobStore = (database: ApiDatabaseValue) => {
  const failure = (operation: string) => (cause: unknown) =>
    new OperationError({ operation, cause });

  const findJob = (jobId: string) =>
    database
      .select(
        pick(getColumns(notificationJobTable), [
          "id",
          "targetId",
          "ruleId",
          "ownerId",
          "ownerType",
          "sourceEntityId",
          "sourceEntityType",
          "status",
          "attemptCount",
        ]),
      )
      .from(notificationJobTable)
      .where(eq(notificationJobTable.id, jobId))
      .limit(1)
      .pipe(
        Effect.mapBoth({
          onFailure: failure("notifications.jobStore.findJob"),
          onSuccess: (rows) => rows[0] ?? null,
        }),
      );

  const findDispatchJob = (jobId: string, retrying: boolean) =>
    database
      .select({
        ...pick(getColumns(notificationJobTable), [
          "id",
          "ruleId",
          "ownerType",
          "ownerId",
          "sourceEntityType",
          "payloadSnapshot",
          "attemptCount",
        ]),
        rule: pick(getColumns(notificationRuleTable), [
          "ownerType",
          "ownerId",
          "guildId",
          "triggerType",
          "world",
          "scheduleIntervalType",
          "name",
          "filters",
          "contentTemplate",
        ]),
        target: pick(getColumns(notificationTargetTable), [
          "ownerType",
          "ownerId",
          "active",
          "canSend",
          "metadata",
          "externalId",
          "targetType",
        ]),
      })
      .from(notificationJobTable)
      .innerJoin(
        notificationRuleTable,
        eq(notificationJobTable.ruleId, notificationRuleTable.id),
      )
      .innerJoin(
        notificationTargetTable,
        eq(notificationJobTable.targetId, notificationTargetTable.id),
      )
      .where(eligibleJobForAttempt(jobId, retrying))
      .pipe(
        Effect.mapBoth({
          onFailure: failure("notifications.jobStore.findDispatchJob"),
          onSuccess: (rows) => rows[0] ?? null,
        }),
      );

  const claimDiscordDelivery = Effect.fn("notifications.claimDiscordDelivery")(
    function* (jobId: string, attempt: number) {
      const now = new Date(yield* Clock.currentTimeMillis);

      const claimed = yield* database
        .update(notificationJobTable)
        .set({ discordSendStartedAt: now, updatedAt: now })
        .where(
          and(
            eq(notificationJobTable.id, jobId),
            eq(notificationJobTable.status, "PROCESSING"),
            eq(notificationJobTable.attemptCount, attempt),
            isNull(notificationJobTable.discordSendStartedAt),
          ),
        )
        .returning({ id: notificationJobTable.id });

      return claimed.length > 0;
    },
  );

  const claimJob = (
    jobId: string,
    retrying: boolean,
    expectedAttempt: number,
  ) =>
    database
      .update(notificationJobTable)
      .set({
        status: "PROCESSING",
        blockedReason: null,
        attemptCount: sql`${notificationJobTable.attemptCount} + 1`,
        updatedAt: new Date(),
      })
      .where(
        and(
          eligibleJobForAttempt(jobId, retrying, expectedAttempt),
          lt(notificationJobTable.attemptCount, NOTIFICATION_DELIVERY_ATTEMPTS),
        ),
      )
      .returning({ id: notificationJobTable.id })
      .pipe(
        Effect.mapBoth({
          onFailure: failure("notifications.jobStore.claim"),
          onSuccess: (rows) => rows.length > 0,
        }),
      );

  const failClaim = (
    jobId: string,
    attemptCount: number,
    values: Pick<
      typeof notificationJobTable.$inferInsert,
      "status" | "lastError" | "processedAt"
    >,
  ) =>
    database
      .update(notificationJobTable)
      .set({ ...values, updatedAt: new Date() })
      .where(
        and(
          eq(notificationJobTable.id, jobId),
          inArray(notificationJobTable.status, ["PROCESSING", "PENDING"]),
          eq(notificationJobTable.attemptCount, attemptCount),
          isNull(notificationJobTable.discordSendStartedAt),
        ),
      )
      .returning({ id: notificationJobTable.id })
      .pipe(
        Effect.mapBoth({
          onFailure: failure("notifications.jobStore.failClaim"),
          onSuccess: (rows) => rows.length > 0,
        }),
      );

  const blockJob = (
    jobId: string,
    reason: string,
    retrying: boolean,
    expectedAttempt: number,
  ) =>
    database
      .update(notificationJobTable)
      .set({
        status: "BLOCKED",
        blockedReason: reason,
        lastError: reason,
        updatedAt: new Date(),
      })
      .where(eligibleJobForAttempt(jobId, retrying, expectedAttempt))
      .pipe(
        Effect.asVoid,
        Effect.mapError(failure("notifications.jobStore.block")),
      );

  const cancelJob = (
    jobId: string,
    reason: string,
    retrying: boolean,
    expectedAttempt: number,
  ) =>
    database
      .update(notificationJobTable)
      .set({
        status: "CANCELED",
        blockedReason: reason,
        lastError: reason,
        processedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eligibleJobForAttempt(jobId, retrying, expectedAttempt))
      .returning({ id: notificationJobTable.id })
      .pipe(
        Effect.mapBoth({
          onSuccess: (rows) => rows.length > 0,
          onFailure: failure("notifications.jobStore.cancel"),
        }),
      );

  const recoverInterruptedDispatches = (
    unclaimedBefore: Date,
    startedBefore: Date,
    now: Date,
    limit: number,
  ) => {
    const jobs = notificationJobTable;

    const abandoned = database
      .select({ id: jobs.id })
      .from(jobs)
      .where(
        and(
          eq(jobs.status, "PROCESSING"),
          or(
            lt(jobs.discordSendStartedAt, startedBefore),
            and(
              isNull(jobs.discordSendStartedAt),
              lt(jobs.updatedAt, unclaimedBefore),
            ),
          ),
        ),
      )
      .orderBy(asc(jobs.updatedAt), asc(jobs.id))
      .limit(limit)
      .for("update", { skipLocked: true });

    const retry = and(
      isNull(jobs.discordSendStartedAt),
      lt(jobs.attemptCount, NOTIFICATION_DELIVERY_ATTEMPTS),
    );

    return database
      .update(jobs)
      .set({
        status: sql`case when ${retry} then 'PENDING' else 'FAILED'::"NotificationJobStatus" end`,
        lastError: sql`case when ${isNull(jobs.discordSendStartedAt)} then 'Discord dispatch interrupted' else 'Discord delivery outcome unknown' end`,
        processedAt: sql`case when ${retry} then null else ${now.toISOString()}::timestamp end`,
        updatedAt: now,
      })
      .where(inArray(jobs.id, abandoned))
      .returning({
        id: jobs.id,
        status: jobs.status,
        ownerType: jobs.ownerType,
        ownerId: jobs.ownerId,
        ruleId: jobs.ruleId,
        sourceEntityType: jobs.sourceEntityType,
      })
      .pipe(
        Effect.mapError(
          failure("notifications.jobStore.recoverInterruptedDispatches"),
        ),
      );
  };

  const findOverdue = (before: Date, limit: number) =>
    database
      .select({
        id: notificationJobTable.id,
        ruleId: notificationJobTable.ruleId,
        ownerType: notificationJobTable.ownerType,
        ownerId: notificationJobTable.ownerId,
        sourceEntityType: notificationJobTable.sourceEntityType,
        scheduledFor: notificationJobTable.scheduledFor,
        maxSpawnTime: sql<
          string | null
        >`${notificationJobTable.payloadSnapshot}->>'maxSpawnTime'`,
      })
      .from(notificationJobTable)
      .where(
        and(
          eq(notificationJobTable.status, "PENDING"),
          lt(notificationJobTable.scheduledFor, before),
        ),
      )
      .orderBy(asc(notificationJobTable.scheduledFor))
      .limit(limit)
      .pipe(Effect.mapError(failure("notifications.jobStore.findOverdue")));

  const findStalledRecurringRules = (
    before: Date,
    afterRuleId: number,
    limit: number,
  ) =>
    database
      .select({ id: notificationRuleTable.id })
      .from(notificationRuleTable)
      .where(
        and(
          gt(notificationRuleTable.id, afterRuleId),
          eq(notificationRuleTable.enabled, true),
          isNotNull(notificationRuleTable.scheduleIntervalType),
          ne(notificationRuleTable.scheduleIntervalType, "ONCE"),
          lt(notificationRuleTable.scheduledAt, before),
          or(
            isNull(notificationRuleTable.scheduledUntil),
            gte(notificationRuleTable.scheduledUntil, before),
          ),
          notExists(
            database
              .select({ id: notificationJobTable.id })
              .from(notificationJobTable)
              .where(
                and(
                  eq(notificationJobTable.ruleId, notificationRuleTable.id),
                  eq(
                    notificationJobTable.scheduledFor,
                    notificationRuleTable.scheduledAt,
                  ),
                  inArray(notificationJobTable.status, [
                    "PENDING",
                    "PROCESSING",
                    "BLOCKED",
                  ]),
                ),
              ),
          ),
        ),
      )
      .orderBy(asc(notificationRuleTable.id))
      .limit(limit)
      .pipe(
        Effect.mapBoth({
          onSuccess: (rows) => rows.map(({ id }) => id),
          onFailure: failure(
            "notifications.jobStore.findStalledRecurringRules",
          ),
        }),
      );

  const closeMissed = (jobId: string, reason: string) =>
    Effect.gen(function* () {
      const now = new Date(yield* Clock.currentTimeMillis);

      return yield* database
        .update(notificationJobTable)
        .set({
          status: "FAILED",
          lastError: reason,
          processedAt: now,
          updatedAt: now,
        })
        .where(
          and(
            eq(notificationJobTable.id, jobId),
            eq(notificationJobTable.status, "PENDING"),
          ),
        )
        .returning({ id: notificationJobTable.id });
    }).pipe(
      Effect.mapBoth({
        onFailure: failure("notifications.jobStore.closeMissed"),
        onSuccess: (rows) => rows.length > 0,
      }),
    );

  const recordDelivery = (options: NotificationDeliveryUpdate) =>
    database
      .transaction((transaction) =>
        Effect.gen(function* () {
          const updatedAt = new Date(yield* Clock.currentTimeMillis);

          const changed = yield* transaction
            .update(notificationJobTable)
            .set({ ...options.job, updatedAt })
            .where(
              and(
                eq(notificationJobTable.id, options.jobId),
                isNotNull(notificationJobTable.discordSendStartedAt),
                options.job.status === "SENT"
                  ? inArray(notificationJobTable.status, [
                      "PROCESSING",
                      "FAILED",
                    ])
                  : eq(notificationJobTable.status, "PROCESSING"),
                eq(notificationJobTable.attemptCount, options.attempt),
              ),
            )
            .returning({ id: notificationJobTable.id });

          if (!changed.length) return false;
          yield* transaction
            .update(notificationTargetTable)
            .set({ ...options.target, updatedAt })
            .where(eq(notificationTargetTable.id, options.targetId));

          return true;
        }),
      )
      .pipe(
        Effect.mapError(failure("notifications.jobStore.recordDelivery")),
        withAdapterSpan(
          "notifications.jobStore.recordDelivery.transaction",
          "notifications.drizzle",
        ),
      );

  const findRules = (ruleIds: readonly number[]) =>
    Effect.gen(function* () {
      if (ruleIds.length === 0) return [];

      const rules = yield* database
        .select()
        .from(notificationRuleTable)
        .where(inArray(notificationRuleTable.id, [...ruleIds]))
        .orderBy(asc(notificationRuleTable.id));

      if (rules.length === 0) return [];

      const targets = yield* readNotificationRuleTargets(
        database,
        rules.map(({ id }) => id),
      );

      return rules.map((rule): NotificationRuleWithTargets => ({
        ...rule,
        targets: [...(targets.get(rule.id) ?? [])],
      }));
    }).pipe(Effect.mapError(failure("notifications.jobStore.findRules")));

  const findRule = (ruleId: number) =>
    findRules([ruleId]).pipe(Effect.map((rules) => rules[0] ?? null));

  const findTimers = (guildId: string, world: string | null) =>
    database
      .select({
        guildId: timerTable.guildId,
        world: timerTable.world,
        npcId: timerTable.npcId,
        timerKey: timerTable.timerKey,
        minSpawnTime: timerTable.minSpawnTime,
        maxSpawnTime: timerTable.maxSpawnTime,
        npc: timerTable.npc,
      })
      .from(timerTable)
      .where(
        and(
          eq(timerTable.guildId, guildId),
          isNull(timerTable.deletedAt),
          world ? eq(timerTable.world, world) : undefined,
        ),
      )
      .pipe(Effect.mapError(failure("notifications.jobStore.findTimers")));

  const cycleStatuses = (ruleId: number, scheduledFor: Date) =>
    database
      .select({ status: notificationJobTable.status })
      .from(notificationJobTable)
      .where(
        and(
          eq(notificationJobTable.ruleId, ruleId),
          eq(notificationJobTable.scheduledFor, scheduledFor),
          eq(notificationJobTable.sourceEntityType, "scheduled-message"),
        ),
      )
      .pipe(Effect.mapError(failure("notifications.jobStore.cycleStatuses")));

  const advanceRule = (ruleId: number, current: Date, next: Date) =>
    database
      .update(notificationRuleTable)
      .set({ scheduledAt: next, updatedAt: new Date() })
      .where(
        and(
          eq(notificationRuleTable.id, ruleId),
          eq(notificationRuleTable.scheduledAt, current),
        ),
      )
      .returning({ id: notificationRuleTable.id })
      .pipe(
        Effect.mapBoth({
          onFailure: failure("notifications.jobStore.advanceRule"),
          onSuccess: (rows) => rows.length > 0,
        }),
      );

  const prune = (
    ownerType: NotificationOwnerType,
    ownerId: string,
    statuses: readonly NotificationJobStatus[],
    offset: number,
  ) =>
    database
      .delete(notificationJobTable)
      .where(
        inArray(
          notificationJobTable.id,
          database
            .select({ id: notificationJobTable.id })
            .from(notificationJobTable)
            .where(
              and(
                eq(notificationJobTable.ownerType, ownerType),
                eq(notificationJobTable.ownerId, ownerId),
                inArray(notificationJobTable.status, [...statuses]),
              ),
            )
            .orderBy(
              desc(notificationJobTable.updatedAt),
              desc(notificationJobTable.id),
            )
            .offset(offset),
        ),
      )
      .pipe(
        Effect.asVoid,
        Effect.mapError(failure("notifications.jobStore.prune")),
      );

  return {
    advanceRule,
    blockJob,
    cancelJob,
    findStalledRecurringRules,
    claimDiscordDelivery,
    claimJob,
    recoverInterruptedDispatches,
    closeMissed,
    cycleStatuses,
    failClaim,
    findJob,
    findDispatchJob,
    findOverdue,
    findRule,
    findRules,
    findTimers,
    prune,
    recordDelivery,
  };
};

export type NotificationJobStore = ReturnType<typeof makeNotificationJobStore>;
