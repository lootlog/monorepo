import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";
import { Capability } from "@lootlog/schema/permissions";
import { HeroRunsData } from "#src/hero-runs/hero-runs-data";
import type { DataEffect } from "#src/hero-sightings/hero-sightings-data";
import { LootlogApi } from "../../lootlog-api.js";
import {
  identity,
  requireGuild,
  toHttpResponse,
} from "../hero-sightings/hero-sightings-access.js";

const data = <A>(
  operation: (service: HeroRunsData["Service"]) => DataEffect<A>,
) => Effect.flatMap(HeroRunsData, operation);

const readable = (guildId: string) =>
  requireGuild(guildId, Capability.LOOTLOG_HERO_SIGHTINGS_READ);

const writable = (guildId: string) =>
  requireGuild(guildId, Capability.LOOTLOG_HERO_SIGHTINGS_WRITE);

const runId = (value: string) => Number.parseInt(value, 10);

export const HeroRunsHandlers = HttpApiBuilder.group(
  LootlogApi,
  "hero-runs",
  (handlers) =>
    handlers
      .handle("getAllHeroRuns", ({ query }) =>
        toHttpResponse(
          Effect.flatMap(identity, (current) =>
            data((service) => service.getAll(current, query.world)),
          ),
        ),
      )
      .handle("getHeroRuns", ({ params, query }) =>
        toHttpResponse(
          Effect.flatMap(readable(params.guildId), (access) =>
            data((service) => service.getGuildRuns(access, query.world)),
          ),
        ),
      )
      .handle("getHeroRunHistory", ({ params, query }) =>
        toHttpResponse(
          Effect.flatMap(readable(params.guildId), (access) =>
            data((service) =>
              service.getHistory(access, query.world, query.hero),
            ),
          ),
        ),
      )
      .handle("getHeroRunRanking", ({ params, query }) =>
        toHttpResponse(
          Effect.flatMap(readable(params.guildId), (access) =>
            data((service) =>
              service.getRanking(access, query.world, query.week),
            ),
          ),
        ),
      )
      .handle("getHeroSpotVisits", ({ params, query }) =>
        toHttpResponse(
          Effect.flatMap(readable(params.guildId), (access) =>
            data((service) => service.getSpotVisits(access, query)),
          ),
        ),
      )
      .handle("reportHeroSpotVisits", ({ params, payload }) =>
        toHttpResponse(
          Effect.flatMap(writable(params.guildId), (access) =>
            data((service) => service.reportSpotVisits(access, payload)),
          ),
        ),
      )
      .handle("startHeroRun", ({ params, payload }) =>
        toHttpResponse(
          Effect.flatMap(writable(params.guildId), (access) =>
            data((service) => service.start(access, payload)),
          ),
        ),
      )
      .handle("visitHeroRunMap", ({ params, payload }) =>
        toHttpResponse(
          Effect.flatMap(writable(params.guildId), (access) =>
            data((service) =>
              service.visit(access, runId(params.runId), payload.mapId),
            ),
          ),
        ),
      )
      .handle("finishHeroRun", ({ params, payload }) =>
        toHttpResponse(
          Effect.flatMap(writable(params.guildId), (access) =>
            data((service) =>
              service.finish(access, runId(params.runId), payload.outcome),
            ),
          ),
        ),
      ),
);
