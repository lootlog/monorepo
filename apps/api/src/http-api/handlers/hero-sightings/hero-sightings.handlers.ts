import {
  type DataEffect,
  HeroSightingsData,
} from "#src/hero-sightings/hero-sightings-data";
import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";
import { Capability } from "@lootlog/schema/permissions";
import { LootlogApi } from "../../lootlog-api.js";
import {
  identity,
  requireGuild,
  toHttpResponse,
} from "./hero-sightings-access.js";

const data = <A>(
  operation: (service: HeroSightingsData["Service"]) => DataEffect<A>,
) => Effect.flatMap(HeroSightingsData, operation);

const sightingId = (value: string) => Number.parseInt(value, 10);

export const HeroSightingsHandlers = HttpApiBuilder.group(
  LootlogApi,
  "hero-sightings",
  (handlers) =>
    handlers
      .handle("createHeroSighting", ({ payload }) =>
        toHttpResponse(
          Effect.flatMap(identity, (current) =>
            data((service) => service.create(current, payload)),
          ),
        ),
      )
      .handle("getAllHeroSightings", ({ query }) =>
        toHttpResponse(
          Effect.flatMap(identity, (current) =>
            data((service) => service.getAll(current, query.world)),
          ),
        ),
      )
      .handle("getHeroSightings", ({ params, query }) =>
        toHttpResponse(
          Effect.flatMap(
            requireGuild(
              params.guildId,
              Capability.LOOTLOG_HERO_SIGHTINGS_READ,
            ),
            (access) =>
              data((service) => service.getGuildSightings(access, query.world)),
          ),
        ),
      )
      .handle("getHeroSightingHistory", ({ params, query }) =>
        toHttpResponse(
          Effect.flatMap(
            requireGuild(
              params.guildId,
              Capability.LOOTLOG_HERO_SIGHTINGS_READ,
            ),
            (access) =>
              data((service) =>
                service.getHistory(access, query.world, query.hero),
              ),
          ),
        ),
      )
      .handle("addHeroSighting", ({ params, payload }) =>
        toHttpResponse(
          Effect.flatMap(
            requireGuild(
              params.guildId,
              Capability.LOOTLOG_HERO_SIGHTINGS_WRITE,
            ),
            (access) => data((service) => service.addManual(access, payload)),
          ),
        ),
      )
      .handle("withdrawHeroSighting", ({ params }) =>
        toHttpResponse(
          Effect.flatMap(
            requireGuild(
              params.guildId,
              Capability.LOOTLOG_HERO_SIGHTINGS_WRITE,
            ),
            (access) =>
              data((service) =>
                service.withdraw(access, sightingId(params.sightingId)),
              ),
          ),
        ),
      )
      .handle("claimHeroSighting", ({ params, payload }) =>
        toHttpResponse(
          Effect.flatMap(
            requireGuild(
              params.guildId,
              Capability.LOOTLOG_HERO_SIGHTINGS_WRITE,
            ),
            (access) =>
              data((service) =>
                service.claim(access, sightingId(params.sightingId), payload),
              ),
          ),
        ),
      )
      .handle("unclaimHeroSighting", ({ params }) =>
        toHttpResponse(
          Effect.flatMap(
            requireGuild(
              params.guildId,
              Capability.LOOTLOG_HERO_SIGHTINGS_WRITE,
            ),
            (access) =>
              data((service) =>
                service.unclaim(access, sightingId(params.sightingId)),
              ),
          ),
        ),
      ),
);
