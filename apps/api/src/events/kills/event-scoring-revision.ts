import { and, eq, isNull, inArray, sql, getTableColumns } from "drizzle-orm";
import { Effect, Schema } from "effect";
import { normalizeEventScoringRules } from "@lootlog/domain/scoring-normalization";
import type { ApiDatabaseValue } from "#src/database/drizzle/database";
import {
  eventScoringRevisionTable,
  eventTable,
  eventHeroNpcTable,
  eventWindowTable,
} from "#src/database/drizzle/event.schema";
import { targetRules } from "./event-member-points.js";

type Store = Pick<ApiDatabaseValue, "select" | "update" | "insert">;

export function scoringConfig(
  event: Parameters<typeof targetRules>[0],
  hero: Parameters<typeof targetRules>[1] &
    Pick<
      typeof eventHeroNpcTable.$inferSelect,
      | "firstSpawnEligibility"
      | "guardMode"
      | "rollover"
      | "minCharacterLevel"
      | "maxCharacterLevel"
    >,
) {
  return {
    ...targetRules(event, hero),
    firstSpawnEligibility: hero.firstSpawnEligibility,
    guardMode: hero.guardMode,
    rollover: hero.rollover,
    minCharacterLevel: hero.minCharacterLevel,
    maxCharacterLevel: hero.maxCharacterLevel,
  };
}

export type ScoringConfig = ReturnType<typeof scoringConfig>;

const persisted = Schema.Struct({
  scoringMode: Schema.Literals(["SIMPLE", "ADVANCED"]),
  scoringRules: Schema.Unknown,
  usesTargetRules: Schema.Boolean,
  guardMode: Schema.Literals(["ASSIGNED", "ACTIVE_ASSIGNED", "AUTOMATIC"]),
  rollover: Schema.Literals(["KEEP", "CLEAR", "CONFIRM"]),
  minCharacterLevel: Schema.NullOr(Schema.Finite),
  maxCharacterLevel: Schema.NullOr(Schema.Finite),
  multiplier: Schema.Finite,
  fixed: Schema.NullOr(Schema.Finite),
  firstSpawnEligibility: Schema.Literals([
    "ASSIGNED",
    "ON_MAP",
    "ONLINE_ON_WORLD",
  ]),
});

export const activeTargetWindow = and(
  eq(eventWindowTable.heroNpcId, eventHeroNpcTable.id),
  isNull(eventWindowTable.closedAt),
  isNull(eventWindowTable.outcome),
);

export const windowRevision = and(
  eq(eventScoringRevisionTable.id, eventWindowTable.scoringRevisionId),
  eq(eventScoringRevisionTable.eventId, eventHeroNpcTable.eventId),
);

const config = eventScoringRevisionTable.config;

export const activeGuardHero = {
  ...getTableColumns(eventHeroNpcTable),
  guardMode: sql<
    ScoringConfig["guardMode"]
  >`coalesce(${config} ->> 'guardMode', ${eventHeroNpcTable.guardMode})`,
  minCharacterLevel: sql<
    number | null
  >`case when ${config} is null then ${eventHeroNpcTable.minCharacterLevel} else (${config} ->> 'minCharacterLevel')::integer end`,
  maxCharacterLevel: sql<
    number | null
  >`case when ${config} is null then ${eventHeroNpcTable.maxCharacterLevel} else (${config} ->> 'maxCharacterLevel')::integer end`,
};

export const scoringTargetColumns = {
  pointsMultiplier: eventHeroNpcTable.pointsMultiplier,
  scoringRules: eventHeroNpcTable.scoringRules,
  firstSpawnPoints: eventHeroNpcTable.firstSpawnPoints,
  firstSpawnEligibility: eventHeroNpcTable.firstSpawnEligibility,
  guardMode: eventHeroNpcTable.guardMode,
  rollover: eventHeroNpcTable.rollover,
  minCharacterLevel: eventHeroNpcTable.minCharacterLevel,
  maxCharacterLevel: eventHeroNpcTable.maxCharacterLevel,
};

export function activeTargetPolicy(
  revision: (typeof eventScoringRevisionTable.$inferSelect)["config"] | null,
) {
  if (!revision) return {};
  const current = Schema.decodeUnknownSync(persisted)(revision);

  return {
    activeGuardMode: current.guardMode,
    activeRollover: current.rollover,
    activeFirstSpawnEligibility: current.firstSpawnEligibility,
    activePointsMultiplier: current.multiplier,
    activeFirstSpawnPoints: current.fixed,
    activeMinCharacterLevel: current.minCharacterLevel,
    activeMaxCharacterLevel: current.maxCharacterLevel,
  };
}

export function decodeScoringConfig(
  config: (typeof eventScoringRevisionTable.$inferSelect)["config"] | undefined,
): ScoringConfig {
  const row = Schema.decodeUnknownSync(persisted)(config);

  return {
    ...row,
    scoringRules:
      row.scoringMode === "ADVANCED"
        ? normalizeEventScoringRules(row.scoringRules)
        : null,
  };
}

export function scoringRevision(eventId: string, config: ScoringConfig) {
  const id = new Bun.CryptoHasher("sha256")
    .update(JSON.stringify([eventId, config]))
    .digest("hex");

  return { id, eventId, config };
}

export const resolveScoringRevision = Effect.fnUntraced(function* (
  store: Store,
  event: typeof eventTable.$inferSelect,
  hero: typeof eventHeroNpcTable.$inferSelect,
  revisionId?: string | null,
) {
  if (revisionId) {
    const [revision] = yield* store
      .select()
      .from(eventScoringRevisionTable)
      .where(
        and(
          eq(eventScoringRevisionTable.id, revisionId),
          eq(eventScoringRevisionTable.eventId, event.id),
        ),
      );

    return { id: revisionId, config: decodeScoringConfig(revision?.config) };
  }

  const revision = scoringRevision(event.id, scoringConfig(event, hero));
  yield* store
    .insert(eventScoringRevisionTable)
    .values(revision)
    .onConflictDoNothing();

  return revision;
});

export const currentWindowPolicy = Effect.fnUntraced(function* (
  store: Store,
  event: typeof eventTable.$inferSelect,
  hero: typeof eventHeroNpcTable.$inferSelect,
  windowId: string,
) {
  const [window] = yield* store
    .select({ config: eventScoringRevisionTable.config })
    .from(eventWindowTable)
    .leftJoin(
      eventScoringRevisionTable,
      and(
        eq(eventScoringRevisionTable.id, eventWindowTable.scoringRevisionId),
        eq(eventScoringRevisionTable.eventId, event.id),
      ),
    )
    .where(
      and(
        eq(eventWindowTable.id, windowId),
        eq(eventWindowTable.heroNpcId, hero.id),
        isNull(eventWindowTable.closedAt),
        isNull(eventWindowTable.outcome),
      ),
    )
    .for("update", { of: eventWindowTable });

  if (!window) return null;

  return {
    windowId,
    config:
      window.config === null
        ? scoringConfig(event, hero)
        : decodeScoringConfig(window.config),
  };
});

export const activateWindowScoring = Effect.fnUntraced(function* (
  store: Store,
  event: typeof eventTable.$inferSelect,
  hero: typeof eventHeroNpcTable.$inferSelect,
  current: { windowId: string; config: ScoringConfig },
) {
  const revision = scoringRevision(event.id, {
    ...current.config,
    ...targetRules(event, hero),
  });

  yield* store
    .insert(eventScoringRevisionTable)
    .values(revision)
    .onConflictDoNothing();
  yield* store
    .update(eventWindowTable)
    .set({ scoringRevisionId: revision.id })
    .where(
      and(
        eq(eventWindowTable.id, current.windowId),
        eq(eventWindowTable.heroNpcId, hero.id),
        isNull(eventWindowTable.closedAt),
        isNull(eventWindowTable.outcome),
      ),
    );
});

export const snapshotOpenWindows = Effect.fnUntraced(function* (
  store: Store,
  eventId: string,
  heroId?: string,
  reviewsOnly = false,
) {
  const rows = yield* store
    .select({
      id: eventWindowTable.id,
      event: {
        scoringMode: eventTable.scoringMode,
        scoringRules: eventTable.scoringRules,
      },
      hero: scoringTargetColumns,
    })
    .from(eventWindowTable)
    .innerJoin(
      eventHeroNpcTable,
      eq(eventHeroNpcTable.id, eventWindowTable.heroNpcId),
    )
    .innerJoin(eventTable, eq(eventTable.id, eventHeroNpcTable.eventId))
    .where(
      and(
        eq(eventTable.id, eventId),
        heroId ? eq(eventHeroNpcTable.id, heroId) : undefined,
        isNull(eventWindowTable.closedAt),
        isNull(eventWindowTable.scoringRevisionId),
        reviewsOnly ? eq(eventWindowTable.outcome, "REVIEW") : undefined,
      ),
    )
    .for("update", { of: eventWindowTable });

  yield* saveRevisions(
    store,
    rows.map((row) => ({
      id: row.id,
      revision: scoringRevision(eventId, scoringConfig(row.event, row.hero)),
    })),
  );
});

const saveRevisions = Effect.fnUntraced(function* (
  store: Store,
  rows: { id: string; revision: ReturnType<typeof scoringRevision> }[],
) {
  const revisions = Map.groupBy(rows, (row) => row.revision.id);

  for (const [id, windows] of revisions) {
    const first = windows[0];

    if (!first) continue;
    yield* store
      .insert(eventScoringRevisionTable)
      .values(first.revision)
      .onConflictDoNothing();
    yield* store
      .update(eventWindowTable)
      .set({ scoringRevisionId: id })
      .where(
        inArray(
          eventWindowTable.id,
          windows.map((window) => window.id),
        ),
      );
  }
});

export const applyEventScoring = Effect.fnUntraced(function* (
  store: Store,
  eventId: string,
  windowIds: readonly string[],
  next: Parameters<typeof targetRules>[0],
  visible: (level: number | null) => boolean,
) {
  if (!windowIds.length) return false;

  const rows = yield* store
    .select({
      id: eventWindowTable.id,
      level: eventHeroNpcTable.npcLvl,
      config: eventScoringRevisionTable.config,
    })
    .from(eventHeroNpcTable)
    .innerJoin(eventWindowTable, activeTargetWindow)
    .innerJoin(eventScoringRevisionTable, windowRevision)
    .where(
      and(
        eq(eventHeroNpcTable.eventId, eventId),
        isNull(eventHeroNpcTable.retiredAt),
        inArray(eventWindowTable.id, windowIds),
      ),
    )
    .for("update", { of: eventWindowTable });

  if (
    rows.length !== windowIds.length ||
    !rows.every((row) => visible(row.level))
  )
    return false;
  yield* saveRevisions(
    store,
    rows.flatMap((row) => {
      const current = decodeScoringConfig(row.config);

      if (current.usesTargetRules) return [];

      const rules = targetRules(next, {
        scoringRules: null,
        firstSpawnPoints: current.fixed,
        pointsMultiplier: current.multiplier,
      });

      return [
        {
          id: row.id,
          revision: scoringRevision(eventId, { ...current, ...rules }),
        },
      ];
    }),
  );

  return true;
});
