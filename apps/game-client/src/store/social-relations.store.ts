import { Option, Schema } from "effect";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { isEqual } from "es-toolkit";
import { createChangedOnlyStorage } from "./changed-only-storage";
import { storageKey } from "@/lib/storage-key";
import { withFallback } from "@lootlog/schema/stored-value";

export const MARGONEM_RELATION = {
  NONE: 1,
  FRIEND: 2,
  ENEMY: 3,
  CLAN: 4,
  CLAN_ALLY: 5,
  CLAN_ENEMY: 6,
} as const;

export type ClanRelation = "ally" | "enemy";

type CharacterIds = Readonly<Record<string, true>>;

type CharacterSocial = Readonly<{
  enemies: CharacterIds;
  friends: CharacterIds;
}>;

type ClanDiplomacy = Readonly<Record<string, ClanRelation>>;

export type SocialScopes = Readonly<{
  character: string;
  clan: string | null;
}>;

export type PlayerRelationObservation = Readonly<{
  characterId: string;
  clanId?: number;
  relation: number;
}>;

type SocialRelationsState = {
  characters: Readonly<Record<string, CharacterSocial>>;
  clans: Readonly<Record<string, ClanDiplomacy>>;
  observePlayers: (
    scopes: SocialScopes,
    observations: readonly PlayerRelationObservation[],
  ) => void;
  replaceCharacterList: (
    characterScope: string,
    list: keyof CharacterSocial,
    characterIds: readonly string[],
  ) => void;
  replaceClanDiplomacy: (
    clanScope: string,
    relation: ClanRelation,
    clanIds: readonly string[],
  ) => void;
};

const EMPTY_CHARACTER_SOCIAL: CharacterSocial = Object.freeze({
  enemies: Object.freeze({}),
  friends: Object.freeze({}),
});

const EMPTY_CLAN_DIPLOMACY: ClanDiplomacy = Object.freeze({});

const toCharacterIds = (characterIds: readonly string[]): CharacterIds =>
  Object.freeze(
    Object.fromEntries(
      characterIds.flatMap((characterId) =>
        characterId ? [[characterId, true] as const] : [],
      ),
    ),
  );

export const getSocialScopes = (hero: {
  accountId?: string;
  characterId?: string;
  clanId?: number;
  world?: string;
}): SocialScopes | null => {
  if (!hero.world || !hero.accountId || !hero.characterId) return null;

  return {
    character: JSON.stringify([hero.world, hero.accountId, hero.characterId]),
    clan:
      hero.clanId === undefined
        ? null
        : JSON.stringify([hero.world, String(hero.clanId)]),
  };
};

const createRelationBatch = <Value extends true | ClanRelation>(
  current: Readonly<Record<string, Value>>,
) => {
  let next: Record<string, Value> | undefined;

  return {
    set(id: string, value: Value | undefined) {
      if ((next ?? current)[id] === value) return;

      next ??= { ...current };

      if (value === undefined) delete next[id];
      else next[id] = value;
    },
    finish: () => (next ? Object.freeze(next) : current),
  };
};

const applyObservations = (
  currentSocial: CharacterSocial,
  currentDiplomacy: ClanDiplomacy,
  clan: string | null,
  observations: readonly PlayerRelationObservation[],
) => {
  const friends = createRelationBatch(currentSocial.friends);
  const enemies = createRelationBatch(currentSocial.enemies);
  const clans = createRelationBatch(currentDiplomacy);

  for (const { characterId, clanId, relation } of observations) {
    switch (relation) {
      case MARGONEM_RELATION.FRIEND:
        friends.set(characterId, true);
        enemies.set(characterId, undefined);
        break;
      case MARGONEM_RELATION.ENEMY:
        friends.set(characterId, undefined);
        enemies.set(characterId, true);
        break;
      case MARGONEM_RELATION.NONE:
        friends.set(characterId, undefined);
        enemies.set(characterId, undefined);

        if (clan && clanId !== undefined) clans.set(String(clanId), undefined);
        break;
      case MARGONEM_RELATION.CLAN_ALLY:
      case MARGONEM_RELATION.CLAN_ENEMY:
        if (clan && clanId !== undefined)
          clans.set(
            String(clanId),
            relation === MARGONEM_RELATION.CLAN_ALLY ? "ally" : "enemy",
          );
        break;
    }
  }

  const nextFriends = friends.finish();
  const nextEnemies = enemies.finish();

  const social =
    nextFriends === currentSocial.friends &&
    nextEnemies === currentSocial.enemies
      ? currentSocial
      : Object.freeze({ enemies: nextEnemies, friends: nextFriends });

  const diplomacy = clans.finish();

  return { social, diplomacy };
};

const decodePersistedSocialRelations = Schema.decodeUnknownOption(
  Schema.Struct({
    characters: Schema.Record(
      Schema.String,
      Schema.Struct({
        enemies: Schema.Record(Schema.String, Schema.Literal(true)).pipe(
          withFallback({}),
        ),
        friends: Schema.Record(Schema.String, Schema.Literal(true)).pipe(
          withFallback({}),
        ),
      }).pipe(withFallback(EMPTY_CHARACTER_SOCIAL)),
    ).pipe(withFallback({})),
    clans: Schema.Record(
      Schema.String,
      Schema.Record(Schema.String, Schema.Literals(["ally", "enemy"])).pipe(
        withFallback({}),
      ),
    ).pipe(withFallback({})),
  }),
);

export const useSocialRelationsStore = create<SocialRelationsState>()(
  persist(
    (set) => ({
      characters: {},
      clans: {},
      observePlayers: (scopes, observations) =>
        set((state) => {
          const currentSocial =
            state.characters[scopes.character] ?? EMPTY_CHARACTER_SOCIAL;

          const currentDiplomacy = scopes.clan
            ? (state.clans[scopes.clan] ?? EMPTY_CLAN_DIPLOMACY)
            : EMPTY_CLAN_DIPLOMACY;

          const { social, diplomacy } = applyObservations(
            currentSocial,
            currentDiplomacy,
            scopes.clan,
            observations,
          );

          if (social === currentSocial && diplomacy === currentDiplomacy)
            return state;

          return {
            characters:
              social === currentSocial
                ? state.characters
                : { ...state.characters, [scopes.character]: social },
            clans:
              scopes.clan && diplomacy !== currentDiplomacy
                ? { ...state.clans, [scopes.clan]: diplomacy }
                : state.clans,
          };
        }),
      replaceCharacterList: (characterScope, list, characterIds) =>
        set((state) => {
          const social =
            state.characters[characterScope] ?? EMPTY_CHARACTER_SOCIAL;

          const ids = toCharacterIds(characterIds);

          if (isEqual(social[list], ids)) return state;

          return {
            characters: {
              ...state.characters,
              [characterScope]: Object.freeze({
                ...social,
                [list]: ids,
              }),
            },
          };
        }),
      replaceClanDiplomacy: (clanScope, relation, clanIds) =>
        set((state) => {
          const current = state.clans[clanScope] ?? EMPTY_CLAN_DIPLOMACY;

          const kept = Object.entries(current).filter(
            ([, currentRelation]) => currentRelation !== relation,
          );

          const diplomacy = Object.fromEntries([
            ...kept,
            ...clanIds.flatMap((id) => (id ? [[id, relation]] : [])),
          ]);

          if (isEqual(current, diplomacy)) return state;

          return {
            clans: {
              ...state.clans,
              [clanScope]: Object.freeze(diplomacy),
            },
          };
        }),
    }),
    {
      name: storageKey("ll:social-relations:state"),
      storage: createChangedOnlyStorage(createJSONStorage(() => localStorage)),
      partialize: (state) => ({
        characters: state.characters,
        clans: state.clans,
      }),
      merge: (persisted, current) =>
        Option.match(decodePersistedSocialRelations(persisted), {
          onNone: () => current,
          onSome: (decoded) => ({ ...current, ...decoded }),
        }),
    },
  ),
);
