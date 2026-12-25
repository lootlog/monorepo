import { MessageChannel } from "node:worker_threads";
import { afterEach, vi } from "vitest";

Object.defineProperty(globalThis, "MessageChannel", {
  configurable: true,
  writable: true,
  value: MessageChannel,
});

const rejectUnmockedRequest: typeof fetch = (input) =>
  Promise.reject(
    new TypeError(
      `Unmocked request in a test: ${input instanceof Request ? input.url : String(input)}`,
    ),
  );

globalThis.fetch = rejectUnmockedRequest;

const storageState = new Map<string, string>();

const localStorageMock: Storage = {
  get length() {
    return storageState.size;
  },
  clear: vi.fn<() => void>(() => {
    storageState.clear();
  }),
  getItem: vi.fn<Storage["getItem"]>((key: string) => {
    return storageState.get(key) ?? null;
  }),
  key: vi.fn<Storage["key"]>((index: number) => {
    return Array.from(storageState.keys())[index] ?? null;
  }),
  removeItem: vi.fn<(key: string) => void>((key: string) => {
    storageState.delete(key);
  }),
  setItem: vi.fn<(key: string, value: string) => void>(
    (key: string, value: string) => {
      storageState.set(key, value);
    },
  ),
};

Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: localStorageMock,
});

afterEach(() => {
  localStorageMock.clear();
});

if (typeof window !== "undefined") await import("./setup-dom");
