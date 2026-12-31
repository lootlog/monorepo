import { create } from "zustand";
import type { PersistStorage, StorageValue } from "zustand/middleware";
import { shallow } from "zustand/vanilla/shallow";

const failedWrites = new Map<string, () => void>();

export const useLocalSaveFailed = create(() => false);

export const retryLocalSaves = () => {
  for (const retry of failedWrites.values()) retry();
};

const clearFailedWrite = (name: string) => {
  if (failedWrites.delete(name) && failedWrites.size === 0) {
    useLocalSaveFailed.setState(false);
  }
};

export function createChangedOnlyStorage<State>(
  storage: PersistStorage<State> | undefined,
  mergeWrite?: (state: State, previous: State | undefined) => State,
): PersistStorage<State> {
  let localSnapshot: StorageValue<State> | null = null;

  const remember = (value: StorageValue<State> | null) => {
    localSnapshot = value;

    return value;
  };

  const setItem = (name: string, value: StorageValue<State>) => {
    const previous =
      localSnapshot?.version === value.version ? localSnapshot : null;

    if (previous && shallow(previous.state, value.state)) {
      clearFailedWrite(name);

      return;
    }

    try {
      if (!storage) throw new Error("Local storage is unavailable");

      if ((localSnapshot?.version ?? 0) > (value.version ?? 0)) {
        throw new RangeError("Cannot overwrite a newer storage version");
      }

      const next = mergeWrite
        ? { ...value, state: mergeWrite(value.state, previous?.state) }
        : value;

      const result = storage.setItem(name, next);
      localSnapshot = value;
      clearFailedWrite(name);

      return result;
    } catch {
      failedWrites.set(name, () => setItem(name, value));
      useLocalSaveFailed.setState(true);
    }
  };

  return {
    getItem: (name) => {
      try {
        const stored = storage?.getItem(name) ?? null;

        return stored instanceof Object && "then" in stored
          ? stored.then(remember)
          : remember(stored);
      } catch {
        return remember(null);
      }
    },
    setItem,
    removeItem: (name) => {
      localSnapshot = null;
      clearFailedWrite(name);

      return storage?.removeItem(name);
    },
  };
}
