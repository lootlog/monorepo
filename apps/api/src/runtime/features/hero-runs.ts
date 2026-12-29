import { Effect, Layer } from "effect";
import { eventMessage, RabbitMessaging } from "@lootlog/messaging";
import { RabbitRoutingKey } from "@lootlog/protocol/rabbit/topology";
import type { HeroRunResponse } from "#src/contracts/hero-runs/schemas";
import { ApiDatabase } from "#src/database/drizzle/database";
import { makeHeroSpotVisits } from "#src/hero-runs/hero-spot-visits.data-layer";
import { makeHeroRunReads } from "#src/hero-runs/hero-run-reads.data-layer";
import { HeroRunsData } from "#src/hero-runs/hero-runs-data";
import { makeHeroRunWrites } from "#src/hero-runs/hero-runs.data-layer";

export const makeHeroRunPublisher =
  (rabbit: RabbitMessaging["Service"]) => (run: HeroRunResponse) =>
    rabbit.publish(eventMessage(RabbitRoutingKey.GUILDS_HERO_RUNS_UPDATE, run));

export const heroRunsData = Layer.effect(
  HeroRunsData,
  Effect.gen(function* () {
    const database = yield* ApiDatabase;
    const rabbit = yield* RabbitMessaging;

    return HeroRunsData.of({
      ...makeHeroRunReads(database),
      ...makeHeroSpotVisits(database),
      ...makeHeroRunWrites(database, { publish: makeHeroRunPublisher(rabbit) }),
    });
  }),
);
