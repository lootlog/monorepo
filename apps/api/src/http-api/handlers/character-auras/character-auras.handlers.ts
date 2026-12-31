import type { ForwardAuthIdentity } from "#src/runtime/auth/forward-auth-identity";
import {
  type CharacterAurasFailure,
  CharacterAurasData,
} from "#src/character-auras/character-auras-data";
import { statusCodeResponse } from "#src/shared/http/handler-response";
import type {
  CharacterAuraQuery,
  CharacterAurasResponse,
  OwnCharacterAuraResponse,
} from "#src/contracts/character-auras/schemas";
import { PERSONAL_CHARACTER_AURA_IDS } from "@lootlog/schema/character-aura";
import { Context, Effect } from "effect";
import { GameVersion } from "@lootlog/schema/game-version";
import { HttpApiBuilder } from "effect/http-api";

import { LootlogApi } from "../../lootlog-api.js";

export class CharacterAurasIdentity extends Context.Service<
  CharacterAurasIdentity,
  { readonly userId: Effect.Effect<string, never, ForwardAuthIdentity> }
>()("@lootlog/api/http-api/character-auras/identity") {}

const withUser = <A, E>(
  operation: (
    data: CharacterAurasData["Service"],
    userId: string,
  ) => Effect.Effect<A, E>,
) =>
  Effect.gen(function* () {
    const identity = yield* CharacterAurasIdentity;
    const userId = yield* identity.userId;
    const data = yield* CharacterAurasData;

    return yield* operation(data, userId);
  });

const addedAuras: ReadonlySet<string> = new Set(PERSONAL_CHARACTER_AURA_IDS);

const forCatalog =
  ({ auraCatalog }: CharacterAuraQuery) =>
  <A extends CharacterAurasResponse | OwnCharacterAuraResponse>(
    response: A,
  ): A => {
    if (auraCatalog === "2") return response;

    const auras = response.auras.filter(
      ({ auraId }) => !addedAuras.has(auraId),
    );

    return "personalAuraIds" in response
      ? {
          ...response,
          auras,
          personalAuraIds: response.personalAuraIds.filter(
            (id) => !addedAuras.has(id),
          ),
        }
      : { ...response, auras };
  };

export const getCharacterAuras = (query: CharacterAuraQuery) =>
  Effect.flatMap(CharacterAurasData, (data) => data.getAuras).pipe(
    Effect.map(forCatalog(query)),
  );

export const getOwnCharacterAura = (query: CharacterAuraQuery) =>
  withUser((data, userId) => data.getOwnAura(userId)).pipe(
    Effect.map(forCatalog(query)),
  );

const toHttpResponse = <A, R>(
  effect: Effect.Effect<A, CharacterAurasFailure, R>,
) =>
  Effect.catchTags(effect, {
    CharacterAuraAccessDenied: statusCodeResponse,
    CharacterAurasOperationError: (error) => Effect.die(error.cause),
  });

export const CharacterAurasHandlers = HttpApiBuilder.group(
  LootlogApi,
  "character-auras",
  (handlers) =>
    handlers
      .handle("getAuras", ({ query }) =>
        toHttpResponse(getCharacterAuras(query)),
      )
      .handle("getOwnAura", ({ query }) =>
        toHttpResponse(getOwnCharacterAura(query)),
      )
      .handle("updateOwnAura", ({ payload, query }) =>
        toHttpResponse(
          withUser((data, userId) =>
            data.updateOwnAura(
              userId,
              {
                gameVersion: payload.gameVersion ?? GameVersion.PL,
                gameAccountId: payload.gameAccountId,
                characterId: payload.characterId,
              },
              payload.auraId,
            ),
          ).pipe(Effect.map(forCatalog(query))),
        ),
      ),
);
