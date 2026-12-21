import { InvalidRequestError } from "@lootlog/protocol/http/errors";
import { withAdapterSpan } from "@lootlog/instrumentation/operation";
import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import { Clock, Effect } from "effect";
import type { CreateBattleInput } from "#src/battles/submission/create-battle";
import type { BattleAnalytics } from "#src/battles/analytics/battle-analytics.service";
import type { BattleMetadata } from "#src/battles/catalog/battle-metadata.service";
import type { DrizzleDatabase } from "#src/database/database";
import {
  battles,
  battleSubmissions,
  battleRecordedOutbox,
  battleTimelines,
  battleWarriorFilters,
  battleWarriors,
} from "#src/database/schema";
import { encodeBattleEvents } from "#src/battles/battle-timeline";
import { createBattleId, firstBattleIdAt } from "#src/battles/battle-id";
import type { BattleDeduplication } from "#src/battles/submission/battle-deduplication";
import {
  createBattleSemanticFingerprint,
  normalizeBattleSubmission,
} from "#src/battles/submission/battle-submission";
import { calculateBattleDuration } from "@lootlog/battle-processor/battle-log";
import {
  BattleProcessor,
  type BattleAnalysis,
} from "@lootlog/battle-processor/battle-processor";
import type { Warrior } from "@lootlog/battle-processor/warrior";
import type { BattleRecordedV1 } from "@lootlog/protocol/rabbit/events";
import type { CreateBattleParams } from "#src/battles/battle-service";

const MATCH_WINDOW_MS = 10_000;

type BattleCreationDatabase = Pick<
  DrizzleDatabase,
  "select" | "insert" | "update" | "transaction"
>;

const battleRecordedFact = (
  data: CreateBattleParams["data"],
  userId: string,
  analysis: BattleAnalysis,
  battle: ReturnType<typeof createBattleId>,
  userWarrior: Warrior | undefined,
): BattleRecordedV1 => ({
  version: 1,
  battleId: battle.id,
  userId,
  accountId: data.accountId,
  characterId: data.characterId,
  world: data.world,
  battleType: analysis.type,
  matchmaking: Boolean(analysis.matchmaking),
  won:
    userWarrior !== undefined &&
    analysis.outcome.winningTeam > 0 &&
    userWarrior.team === analysis.outcome.winningTeam,
  unfinished: analysis.outcome.unfinished,
  hasFlee: analysis.outcome.hasFlee,
  occurredAt: battle.createdAt.toISOString(),
});

export const makeBattleCreation = (
  drizzle: BattleCreationDatabase,
  battleAnalyticsService: Pick<BattleAnalytics, "invalidateAnalyticsCache">,
  battleMetadataService: Pick<BattleMetadata, "upsertUserCharacter">,
  deduplication: BattleDeduplication,
  battleRecordedQueued: Effect.Effect<void> = Effect.void,
) => {
  const processor = new BattleProcessor("statistics");

  const preserveCanonicalBattleDuration = Effect.fnUntraced(function* (
    battleId: string,
    duration: number,
    userId: string,
  ) {
    if (duration <= 0) return;

    const updatedAt = new Date(yield* Clock.currentTimeMillis);

    const [updated] = yield* drizzle
      .update(battles)
      .set({ duration, updatedAt })
      .where(
        and(
          eq(battles.id, battleId),
          eq(battles.userId, userId),
          lt(battles.duration, duration),
        ),
      )
      .returning({ id: battles.id })
      .pipe(
        withAdapterSpan("Battles_preserveDuration", "battlelog-infrastructure"),
      );

    if (updated) yield* battleAnalyticsService.invalidateAnalyticsCache(userId);
  });

  const matchRecentBattle = Effect.fnUntraced(
    function* (
      semanticFingerprint: string,
      userId: string,
      submissionId: string | undefined,
      since: Date,
    ) {
      const recent = drizzle
        .select({
          userId: battles.userId,
          submissionId: sql<string>`${submissionId ?? null}::text`.as(
            "submissionId",
          ),
          battleId: battles.id,
        })
        .from(battles)
        .where(
          and(
            eq(battles.userId, userId),
            eq(battles.semanticFingerprint, semanticFingerprint),
            gte(battles.id, firstBattleIdAt(since)),
          ),
        )
        .orderBy(desc(battles.id))
        .limit(1);

      const [match] = submissionId
        ? yield* drizzle
            .insert(battleSubmissions)
            .select(recent.for("key share"))
            .onConflictDoNothing()
            .returning({ battleId: battleSubmissions.battleId })
        : yield* recent;

      return match?.battleId;
    },
    withAdapterSpan(
      "Battles_findRecentFingerprint",
      "battlelog-infrastructure",
    ),
  );

  const getMatchingBattleBySubmissionId = Effect.fnUntraced(function* (
    submissionId: string | undefined,
    userId: string,
    semanticFingerprint: string,
  ) {
    if (!submissionId) return null;

    const [battle] = yield* drizzle
      .select({
        id: battles.id,
        semanticFingerprint: battles.semanticFingerprint,
      })
      .from(battleSubmissions)
      .innerJoin(
        battles,
        and(
          eq(battles.id, battleSubmissions.battleId),
          eq(battles.userId, battleSubmissions.userId),
        ),
      )
      .where(
        and(
          eq(battleSubmissions.userId, userId),
          eq(battleSubmissions.submissionId, submissionId),
        ),
      )
      .limit(1)
      .pipe(
        withAdapterSpan("Battles_findSubmission", "battlelog-infrastructure"),
      );

    if (
      battle &&
      battle.semanticFingerprint !== null &&
      battle.semanticFingerprint !== semanticFingerprint
    ) {
      return yield* new InvalidRequestError(
        "Submission ID is already used for a different battle",
      );
    }

    return battle ?? null;
  });

  const storeBattleInDatabase = Effect.fnUntraced(function* (
    data: CreateBattleInput,
    userId: string,
    semanticFingerprint: string,
  ) {
    const analysis = processor.processBattle(data);

    const userWarrior = analysis.warriors.find(
      (w) => w.originalId === data.characterId,
    );

    const events = encodeBattleEvents(data.events);

    const [, battle] = yield* Effect.all(
      [
        userWarrior
          ? battleMetadataService.upsertUserCharacter({
              userId,
              characterId: data.characterId,
              name: userWarrior.name,
              world: data.world,
              icon: userWarrior.icon,
            })
          : Effect.void,
        drizzle
          .transaction((tx) =>
            Effect.gen(function* () {
              const now = yield* Clock.currentTimeMillis;
              const battleId = createBattleId(now);

              if (data.submissionId) {
                const [claimed] = yield* tx
                  .insert(battleSubmissions)
                  .values({
                    userId,
                    submissionId: data.submissionId,
                    battleId: battleId.id,
                  })
                  .onConflictDoNothing()
                  .returning({ battleId: battleSubmissions.battleId });

                if (!claimed) return null;
              }

              yield* tx.insert(battles).values({
                ...battleId,
                userId,
                updatedAt: battleId.createdAt,
                accountId: data.accountId,
                characterId: data.characterId,
                semanticFingerprint,
                world: data.world,
                duration: analysis.duration,
                type: analysis.type,
                ...analysis.outcome,
                matchmaking: Boolean(analysis.matchmaking),
                ...analysis.matchmaking,
              });

              const warriorValues = analysis.warriors.map((warrior) => ({
                ...warrior,
                battleId: battleId.id,
              }));

              yield* tx.insert(battleWarriors).values(warriorValues);
              yield* tx.insert(battleWarriorFilters).values(
                warriorValues.map((warrior) => ({
                  userId,
                  battleId: warrior.battleId,
                  originalId: warrior.originalId,
                  name: warrior.name,
                  lvl: warrior.lvl,
                  ph: warrior.ph,
                  team: warrior.team,
                })),
              );
              yield* tx.insert(battleTimelines).values({
                battleId: battleId.id,
                userId,
                events,
              });
              yield* tx.insert(battleRecordedOutbox).values({
                event: battleRecordedFact(
                  data,
                  userId,
                  analysis,
                  battleId,
                  userWarrior,
                ),
              });

              return { id: battleId.id, created: true };
            }),
          )
          .pipe(
            withAdapterSpan(
              "Battles_storeTransaction",
              "battlelog-infrastructure",
            ),
          ),
      ],
      { concurrency: "unbounded" },
    );

    if (battle) return battle;

    const existingBattle = yield* getMatchingBattleBySubmissionId(
      data.submissionId,
      userId,
      semanticFingerprint,
    );

    if (existingBattle) {
      if (existingBattle.semanticFingerprint !== null)
        yield* preserveCanonicalBattleDuration(
          existingBattle.id,
          analysis.duration,
          userId,
        );

      return { id: existingBattle.id, created: false };
    }

    return yield* Effect.die(new Error("Battle insert did not return a row"));
  });

  const createBattle = Effect.fnUntraced(function* ({
    data,
    userId,
  }: CreateBattleParams) {
    const normalizedData = normalizeBattleSubmission(data);

    const semanticFingerprint = createBattleSemanticFingerprint({
      data: normalizedData,
      userId,
    });

    const reconcile = (battleId: string) =>
      preserveCanonicalBattleDuration(
        battleId,
        calculateBattleDuration(normalizedData.events),
        userId,
      );

    const existing = yield* getMatchingBattleBySubmissionId(
      normalizedData.submissionId,
      userId,
      semanticFingerprint,
    );

    if (existing) {
      if (existing.semanticFingerprint !== null) yield* reconcile(existing.id);

      return { battleId: existing.id };
    }

    const now = yield* Clock.currentTimeMillis;

    const since = new Date(now - MATCH_WINDOW_MS);

    return yield* deduplication.runBattleCreationSingleFlight(
      semanticFingerprint,
      Effect.gen(function* () {
        const battleId = yield* matchRecentBattle(
          semanticFingerprint,
          userId,
          normalizedData.submissionId,
          since,
        );

        if (battleId) {
          yield* reconcile(battleId);

          return { battleId };
        }

        const stored = yield* storeBattleInDatabase(
          normalizedData,
          userId,
          semanticFingerprint,
        );

        if (stored.created) {
          yield* battleAnalyticsService.invalidateAnalyticsCache(userId);
          yield* battleRecordedQueued;
        }

        return { battleId: stored.id };
      }),
    );
  });

  return { createBattle };
};
