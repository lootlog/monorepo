import { useEffect, useRef, useState } from "react";

type SharedStoredStateOptions<Value> = {
  storageKey: string;
  params: ReadonlyArray<string>;
  encode: (value: Value) => string;
  decode: (text: string) => Value;
  empty: Value;
};

export const readStoredValue = <Value>({
  storageKey,
  decode,
  empty,
}: SharedStoredStateOptions<Value>): Value => {
  try {
    const stored = localStorage.getItem(storageKey);

    return stored === null ? empty : decode(stored);
  } catch {
    return empty;
  }
};

const readInitialValue = <Value>(
  options: SharedStoredStateOptions<Value>,
): Value => {
  const url = new URL(window.location.href);
  const param = options.params.find((name) => url.searchParams.has(name));

  if (param === undefined) return readStoredValue(options);

  const shared = url.searchParams.get(param) ?? "";

  for (const name of options.params) url.searchParams.delete(name);

  window.history.replaceState(window.history.state, "", url);

  return options.decode(shared);
};

const writeStoredValue = <Value>(
  { storageKey, encode }: SharedStoredStateOptions<Value>,
  value: Value,
) => {
  try {
    localStorage.setItem(storageKey, encode(value));
  } catch {}
};

export const useSharedStoredState = <Value>(
  options: SharedStoredStateOptions<Value>,
) => {
  const [value, setValue] = useState<Value | null>(null);
  const hasReadInitialValue = useRef(false);
  const { empty } = options;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- reads the shared-link URL and local storage once after hydration, which the server render cannot see
  useEffect(() => {
    if (hasReadInitialValue.current) return;

    hasReadInitialValue.current = true;
    setValue(readInitialValue(options));
  }, [options]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- writes the edited value to local storage
  useEffect(() => {
    if (value !== null) writeStoredValue(options, value);
  }, [value, options]);

  const update = (change: (current: Value) => Value) =>
    setValue((current) => change(current ?? empty));

  return [value ?? empty, update] as const;
};
