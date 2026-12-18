import { BunRuntime } from "@effect/platform-bun";
import { BattleProcessor } from "@lootlog/battle-processor/battle-processor";
import { and, asc, eq, gt, lte } from "drizzle-orm";
import { Config, Duration, Effect, Option, Schedule } from "effect";
import { firstBattleIdAt } from "#src/battles/battle-id";
import { decodeBattleEvents } from "#src/battles/battle-timeline";
import {
  drizzleDatabaseEffect,
  PgClientLive,
  type DrizzleDatabase,
} from "#src/database/database";
import { battleTimelines, battleWarriors } from "#src/database/schema";

type ReprocessOptions = {
  readonly after: Option.Option<string>;
  readonly until: Option.Option<string>;
  readonly batchSize: number;
  readonly pause: Duration.Duration;
};

type ReprocessDatabase = Pick<DrizzleDatabase, "select" | "transaction">;

const reprocessOptionsConfig = Config.all({
  after: Config.option(Config.String("REPROCESS_AFTER_BATTLE_ID")),
  until: Config.option(Config.String("REPROCESS_UNTIL_BATTLE_ID")),
  batchSize: Config.Int("REPROCESS_BATCH_SIZE").pipe(Config.withDefault(200)),
  pause: Config.Int("REPROCESS_PAUSE_MS").pipe(
    Config.withDefault(500),
    Config.map(Duration.millis),
  ),
});

const recomputeWarriorStats = (stored: Uint8Array) =>
  new BattleProcessor("statistics")
    .processBattle({
      accountId: "",
      characterId: "",
      world: "",
      events: [...decodeBattleEvents(stored)],
    })
    .warriors.map(
      ({
        originalId,
        name: _name,
        lvl: _lvl,
        prof: _prof,
        icon: _icon,
        team: _team,
        ph: _ph,
        ...stats
      }) => ({ originalId, stats }),
    );

export const reprocessBattles = Effect.fn("Battles.reprocess")(function* (
  database: ReprocessDatabase,
  options: ReprocessOptions,
) {
  let cursor = Option.getOrElse(options.after, () =>
    firstBattleIdAt(new Date(0)),
  );

  let reprocessed = 0;
  let unreadable = 0;

  while (true) {
    const timelines = yield* database
      .select({
        battleId: battleTimelines.battleId,
        events: battleTimelines.events,
      })
      .from(battleTimelines)
      .where(
        and(
          gt(battleTimelines.battleId, cursor),
          Option.match(options.until, {
            onNone: () => undefined,
            onSome: (until) => lte(battleTimelines.battleId, until),
          }),
        ),
      )
      .orderBy(asc(battleTimelines.battleId))
      .limit(options.batchSize);

    const last = timelines.at(-1);

    if (!last) break;

    const updates = timelines.flatMap(({ battleId, events }) => {
      try {
        return recomputeWarriorStats(events).map((warrior) => ({
          battleId,
          ...warrior,
        }));
      } catch {
        unreadable++;

        return [];
      }
    });

    yield* database
      .transaction((tx) =>
        Effect.forEach(
          updates,
          ({ battleId, originalId, stats }) =>
            tx
              .update(battleWarriors)
              .set(stats)
              .where(
                and(
                  eq(battleWarriors.battleId, battleId),
                  eq(battleWarriors.originalId, originalId),
                ),
              ),
          { discard: true },
        ),
      )
      .pipe(Effect.retry(Schedule.recurs(3)));

    cursor = last.battleId;
    reprocessed += timelines.length;

    yield* Effect.logInfo("Battles reprocessed").pipe(
      Effect.annotateLogs({ cursor, reprocessed, unreadable }),
    );

    yield* Effect.sleep(options.pause);
  }

  return { cursor, reprocessed, unreadable };
});

if (import.meta.main) {
  BunRuntime.runMain(
    Effect.gen(function* () {
      const result = yield* reprocessBattles(
        yield* drizzleDatabaseEffect,
        yield* reprocessOptionsConfig,
      );

      yield* Effect.logInfo("Battle reprocessing complete").pipe(
        Effect.annotateLogs(result),
      );
    }).pipe(Effect.provide(PgClientLive)),
  );
}
