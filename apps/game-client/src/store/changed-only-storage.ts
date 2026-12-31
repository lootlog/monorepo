import type { PersistStorage, StorageValue } from "zustand/middleware";
import { shallow } from "zustand/vanilla/shallow";

export function createChangedOnlyStorage<State>(
  storage: PersistStorage<State> | undefined,
  mergeWrite?: (state: State, previous: State | undefined) => State,
): PersistStorage<State> | undefined {
  if (!storage) return storage;

  let localSnapshot: StorageValue<State> | null = null;

  const remember = (value: StorageValue<State> | null) => {
    localSnapshot = value;

    return value;
  };

  return {
    getItem: (name) => {
      const stored = storage.getItem(name);

      return stored instanceof Object && "then" in stored
        ? stored.then(remember)
        : remember(stored);
    },
    setItem: (name, value) => {
      const previous =
        localSnapshot?.version === value.version ? localSnapshot : null;

      if (previous && shallow(previous.state, value.state)) return;

      const next = mergeWrite
        ? { ...value, state: mergeWrite(value.state, previous?.state) }
        : value;

      const result = storage.setItem(name, next);
      localSnapshot = value;

      return result;
    },
    removeItem: (name) => {
      localSnapshot = null;

      return storage.removeItem(name);
    },
  };
}
