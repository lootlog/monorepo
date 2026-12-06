import { TaggedError as TaggedErrorClass } from "effect/Schema";
import { Context, Effect, Schema } from "effect";
import type { GameVersion } from "@lootlog/schema/game-version";
import type {
  CharacterAuraGrantHolders,
  CharacterAuraGrants,
  CharacterAuraId,
  PersonalCharacterAuraId,
} from "@lootlog/schema/character-aura";
import type {
  CharacterAurasResponse,
  OwnCharacterAuraResponse,
} from "#src/contracts/character-auras/schemas";

export class CharacterAuraAccessDenied extends TaggedErrorClass<
  CharacterAuraAccessDenied,
  { readonly brand: unique symbol }
>()("CharacterAuraAccessDenied", { status: Schema.Literal(403) }) {}

export class CharacterAuraTaken extends TaggedErrorClass<
  CharacterAuraTaken,
  { readonly brand: unique symbol }
>()("CharacterAuraTaken", { status: Schema.Literal(409) }) {}

export class CharacterAurasOperationError extends TaggedErrorClass<
  CharacterAurasOperationError,
  { readonly brand: unique symbol }
>()("CharacterAurasOperationError", { cause: Schema.Defect() }) {}

export interface CharacterAuraCharacter {
  readonly gameVersion: GameVersion;
  readonly gameAccountId: string;
  readonly characterId: string;
}

export type CharacterAurasFailure =
  | CharacterAuraAccessDenied
  | CharacterAuraTaken
  | CharacterAurasOperationError;

type Operation<A> = Effect.Effect<A, CharacterAurasFailure>;

type GrantOperation<A> = Effect.Effect<A, CharacterAurasOperationError>;

export class CharacterAurasData extends Context.Service<
  CharacterAurasData,
  {
    readonly getAuras: Effect.Effect<
      CharacterAurasResponse,
      CharacterAurasOperationError
    >;
    readonly getOwnAura: (
      userId: string,
    ) => Effect.Effect<OwnCharacterAuraResponse, CharacterAurasOperationError>;
    readonly updateOwnAura: (
      userId: string,
      character: CharacterAuraCharacter,
      auraId: CharacterAuraId | null,
    ) => Operation<OwnCharacterAuraResponse>;
    readonly listGrantHolders: GrantOperation<CharacterAuraGrantHolders>;
    readonly getGrants: (userId: string) => GrantOperation<CharacterAuraGrants>;
    readonly grantPersonalAura: (
      operatorUserId: string,
      userId: string,
      auraId: PersonalCharacterAuraId,
    ) => GrantOperation<void>;
    readonly revokePersonalAuras: (userId: string) => GrantOperation<void>;
    readonly refreshUser: (userId: string) => GrantOperation<void>;
  }
>()("@lootlog/api/http-api/character-auras/data") {}
