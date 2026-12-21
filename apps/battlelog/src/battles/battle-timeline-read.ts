import { readableBattle } from "#src/battles/catalog/battle-catalog";
import { ResourceNotFoundError } from "@lootlog/protocol/http/errors";
import { withAdapterSpan } from "@lootlog/instrumentation/operation";

import { Effect } from "effect";
import type { DrizzleDatabase } from "#src/database/database";
import { decodeBattleEvents } from "#src/battles/battle-timeline";
import { parseBattleMoves } from "@lootlog/battle-processor/battle-log";
import { BattleProcessor } from "@lootlog/battle-processor/battle-processor";

type BattleTimelineReadDatabase = {
  query: {
    battles: Pick<DrizzleDatabase["query"]["battles"], "findFirst">;
    battleTimelines: Pick<
      DrizzleDatabase["query"]["battleTimelines"],
      "findFirst"
    >;
  };
};

export const makeBattleTimelineRead = (drizzle: BattleTimelineReadDatabase) => {
  const getSource = Effect.fnUntraced(function* (
    id: string,
    userId: string | null,
  ) {
    const battle = yield* drizzle.query.battles
      .findFirst({
        where: userId === null ? { id, public: true } : { id },
        columns: {
          public: true,
          id: true,
          userId: true,
          accountId: true,
          characterId: true,
          world: true,
        },
      })
      .pipe(
        withAdapterSpan("Battles_getRawSource", "battlelog-infrastructure"),
        Effect.flatMap(readableBattle(id, userId)),
      );

    const timeline = yield* drizzle.query.battleTimelines
      .findFirst({
        where: { battleId: id, userId: battle.userId },
        columns: { events: true },
      })
      .pipe(withAdapterSpan("Battles_getTimeline", "battlelog-infrastructure"));

    if (!timeline)
      return yield* new ResourceNotFoundError(
        `Timeline of battle ${id} is no longer available`,
      );

    return {
      accountId: battle.accountId,
      characterId: battle.characterId,
      world: battle.world,
      events: decodeBattleEvents(timeline.events),
    };
  });

  const getBattleRawData = Effect.fnUntraced(function* (
    id: string,
    userId: string | null,
  ) {
    const { characterId, events } = yield* getSource(id, userId);

    const battleground = events.find((event) => event.f.battleground)?.f
      .battleground;

    return {
      battleId: id,
      rawData: {
        characterId,
        ...(battleground && { battleground }),
        events: parseBattleMoves(events),
      },
    };
  });

  const getBattleTimeline = Effect.fnUntraced(function* (
    id: string,
    userId: string | null,
  ) {
    const source = yield* getSource(id, userId);

    return {
      battleId: id,
      timeline: new BattleProcessor().processBattle(source).battleTimeline,
    };
  });

  return {
    getBattleRawData,
    getBattleTimeline,
    getPublicBattleRaw: (id: string) => getBattleRawData(id, null),
    getPublicBattleTimeline: (id: string) => getBattleTimeline(id, null),
  };
};
