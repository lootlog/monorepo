export const createStoredText = (storageKey: string) => {
  const listeners = new Set<() => void>();

  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    window.addEventListener("storage", listener);

    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", listener);
    };
  };

  const read = (): string | null => {
    try {
      return localStorage.getItem(storageKey);
    } catch {
      return null;
    }
  };

  const write = (text: string) => {
    try {
      localStorage.setItem(storageKey, text);
    } catch {}

    for (const listener of listeners) listener();
  };

  return { subscribe, read, write };
};
