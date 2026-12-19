import { useSyncExternalStore } from "react";
import { createStoredText } from "./stored-text";

export const createStoredPreference = <Value extends string>(
  storageKey: string,
  values: readonly Value[],
  fallback: Value,
) => {
  const stored = createStoredText(storageKey);

  const read = (): Value => {
    const text = stored.read();

    return values.find((value) => value === text) ?? fallback;
  };

  const useValue = () =>
    useSyncExternalStore(stored.subscribe, read, () => fallback);

  const write = (value: Value) => stored.write(value);

  return [useValue, write] as const;
};
