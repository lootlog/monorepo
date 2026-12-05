import { Option, Schema } from "effect";
import { omit } from "es-toolkit";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { withFallback } from "@lootlog/schema/stored-value";
import { storageKey } from "@/lib/storage-key";
import { createChangedOnlyStorage } from "./changed-only-storage";

const MAX_CHARACTER_BUILDS = 50;

const SkillRanks = Schema.Record(Schema.String, Schema.Int);

const CapturedSkills = Schema.Struct({
  ranks: SkillRanks,
  capturedAt: Schema.Finite,
});

const CapturedMastery = Schema.Struct({
  actions: Schema.Array(Schema.Int),
  repeat: Schema.Boolean,
  capturedAt: Schema.Finite,
});

const CharacterBuild = Schema.Struct({
  skills: Schema.optional(CapturedSkills).pipe(withFallback(undefined)),
  mastery: Schema.optional(CapturedMastery).pipe(withFallback(undefined)),
});

type CapturedSkills = typeof CapturedSkills.Type;

type CapturedMastery = typeof CapturedMastery.Type;

export type CharacterBuild = typeof CharacterBuild.Type;

type CharacterBuilds = Readonly<Record<string, CharacterBuild>>;

type CharacterBuildState = {
  characters: CharacterBuilds;
  captureSkills: (characterKey: string, skills: CapturedSkills) => void;
  captureMastery: (characterKey: string, mastery: CapturedMastery) => void;
};

const lastCapturedAt = (build: CharacterBuild | undefined) =>
  Math.max(build?.skills?.capturedAt ?? 0, build?.mastery?.capturedAt ?? 0);

const withCharacterBuild = (
  characters: CharacterBuilds,
  characterKey: string,
  update: Partial<CharacterBuild>,
) => {
  const next = {
    ...characters,
    [characterKey]: { ...characters[characterKey], ...update },
  };

  const keys = Object.keys(next);

  if (keys.length <= MAX_CHARACTER_BUILDS) return next;

  const evicted = keys
    .toSorted((first, second) =>
      first === characterKey
        ? 1
        : second === characterKey
          ? -1
          : lastCapturedAt(next[first]) - lastCapturedAt(next[second]),
    )
    .slice(0, keys.length - MAX_CHARACTER_BUILDS);

  return omit(next, evicted);
};

const decodePersistedCharacterBuilds = Schema.decodeUnknownOption(
  Schema.Struct({
    characters: Schema.Record(Schema.String, CharacterBuild).pipe(
      withFallback({}),
    ),
  }),
);

export const useCharacterBuildStore = create<CharacterBuildState>()(
  persist(
    (set) => ({
      characters: {},
      captureSkills: (characterKey, skills) =>
        set((state) => ({
          characters: withCharacterBuild(state.characters, characterKey, {
            skills,
          }),
        })),
      captureMastery: (characterKey, mastery) =>
        set((state) => ({
          characters: withCharacterBuild(state.characters, characterKey, {
            mastery,
          }),
        })),
    }),
    {
      name: storageKey("ll:character-build:state"),
      storage: createChangedOnlyStorage(createJSONStorage(() => localStorage)),
      partialize: (state) => ({ characters: state.characters }),
      merge: (persisted, current) =>
        Option.match(decodePersistedCharacterBuilds(persisted), {
          onNone: () => current,
          onSome: (decoded) => ({ ...current, ...decoded }),
        }),
    },
  ),
);
