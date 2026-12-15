import { useSyncExternalStore } from "react";

export const createStoredPreference = <Value extends string>(
  storageKey: string,
  values: readonly Value[],
  fallback: Value,
) => {
  const listeners = new Set<() => void>();

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    window.addEventListener("storage", listener);

    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", listener);
    };
  };

  const read = (): Value => {
    try {
      const stored = localStorage.getItem(storageKey);

      return values.find((value) => value === stored) ?? fallback;
    } catch {
      return fallback;
    }
  };

  const write = (value: Value) => {
    try {
      localStorage.setItem(storageKey, value);
    } catch {}

    for (const listener of listeners) listener();
  };

  const useValue = () => useSyncExternalStore(subscribe, read, () => fallback);

  return [useValue, write] as const;
};
