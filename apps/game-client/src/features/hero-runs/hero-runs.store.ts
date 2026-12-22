import { Option, Schema } from "effect";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { KnownHero } from "@lootlog/domain/hero-sightings";
import { storageKey } from "@/lib/storage-key";

const PickedHero = Schema.Struct({
  key: Schema.NonEmptyString,
  name: Schema.NonEmptyString,
  lvl: Schema.Finite,
});

export type PickedHero = typeof PickedHero.Type;

const PersistedState = Schema.Struct({
  heroes: Schema.Array(PickedHero),
  showSpots: Schema.Boolean,
});

const decode = Schema.decodeUnknownOption(PersistedState);

type HeroRunsState = typeof PersistedState.Type & {
  focusedKey: string | null;
};

export const useHeroRunsStore = create<HeroRunsState>()(
  persist(
    (): HeroRunsState => ({ heroes: [], showSpots: true, focusedKey: null }),
    {
      name: storageKey("ll:hero-runs:v1"),
      storage: createJSONStorage(() => localStorage),
      partialize: ({ heroes, showSpots }) => ({ heroes, showSpots }),
      merge: (persisted, current) => ({
        ...current,
        ...Option.getOrElse(decode(persisted), () => ({})),
      }),
    },
  ),
);

export const addPickedHero = ({
  key,
  name,
  lvl,
}: Pick<KnownHero, "key" | "name" | "lvl">): void => {
  useHeroRunsStore.setState(({ heroes }) =>
    heroes.some((hero) => hero.key === key)
      ? {}
      : { heroes: [...heroes, { key, name, lvl }] },
  );
};

export const removePickedHero = (key: string): void => {
  useHeroRunsStore.setState(({ heroes }) => ({
    heroes: heroes.filter((hero) => hero.key !== key),
  }));
};

export const focusHeroRun = (key: string | null): void => {
  useHeroRunsStore.setState({ focusedKey: key });
};
