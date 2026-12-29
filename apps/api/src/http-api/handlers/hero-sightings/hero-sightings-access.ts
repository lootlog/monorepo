import { Capability } from "@lootlog/schema/permissions";
import type { ForwardAuthIdentity } from "#src/runtime/auth/forward-auth-identity";
import {
  type ReauthenticationRequired,
  reauthenticationRequiredResponse,
} from "@lootlog/protocol/http/errors";
import type {
  HeroSightingsGuildAccess,
  HeroSightingsIdentity,
} from "#src/hero-sightings/hero-sightings-data";
import { statusCodeResponse } from "#src/shared/http/handler-response";
import { TaggedError as TaggedErrorClass } from "effect/Schema";
import { Context, Effect, Schema } from "effect";
import { applicationErrorResponse } from "../../application-error-response.js";

import type {
  HeroSightingsDataFailure,
  HeroSightingsNotFound,
} from "#src/hero-sightings/hero-sighting-errors";

export class HeroSightingsAccessDenied extends TaggedErrorClass<
  HeroSightingsAccessDenied,
  { readonly brand: unique symbol }
>()("HeroSightingsAccessDenied", {
  status: Schema.Literals([401, 403]),
  code: Schema.String,
}) {}

export class HeroSightingsAuthorization extends Context.Service<
  HeroSightingsAuthorization,
  {
    readonly identity: Effect.Effect<
      HeroSightingsIdentity,
      HeroSightingsAccessDenied,
      ForwardAuthIdentity
    >;
    readonly requireGuild: (options: {
      readonly guildId: string;
      readonly capability: Capability;
    }) => Effect.Effect<
      HeroSightingsGuildAccess,
      | HeroSightingsAccessDenied
      | HeroSightingsNotFound
      | ReauthenticationRequired,
      ForwardAuthIdentity
    >;
  }
>()("@lootlog/api/http-api/hero-sightings/authorization") {}

export const identity = Effect.flatMap(
  HeroSightingsAuthorization,
  (service) => service.identity,
);

const requireGuild = (guildId: string, capability: Capability) =>
  Effect.flatMap(HeroSightingsAuthorization, (service) =>
    service.requireGuild({ guildId, capability }),
  );

type HeroSightingsHttpFailure =
  | HeroSightingsAccessDenied
  | HeroSightingsDataFailure
  | ReauthenticationRequired;

export const toHttpResponse = <A, R>(
  effect: Effect.Effect<A, HeroSightingsHttpFailure, R>,
) =>
  Effect.catchTags(effect, {
    ApplicationError: applicationErrorResponse,
    HeroSightingsAccessDenied: statusCodeResponse,
    HeroSightingsNotFound: statusCodeResponse,
    ReauthenticationRequired: reauthenticationRequiredResponse,
    HeroSightingsInfrastructureError: (error) => Effect.die(error.cause),
  });

export const readable = (guildId: string) =>
  requireGuild(guildId, Capability.LOOTLOG_HERO_SIGHTINGS_READ);

export const writable = (guildId: string) =>
  requireGuild(guildId, Capability.LOOTLOG_HERO_SIGHTINGS_WRITE);
