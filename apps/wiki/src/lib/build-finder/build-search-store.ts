import { orderBy } from "es-toolkit";
import { create } from "zustand";
import { type PersistStorage, persist } from "zustand/middleware";
import type { EquipmentSet } from "@lootlog/domain/equipment-set";
import type {
  BuildRival,
  BuildRun,
  BuildRunProgress,
  BuildSearchFailure,
} from "@/lib/build-finder/build-run";
import {
  type BuildSettings,
  completeBuildSettings,
} from "@/lib/build-finder/build-settings";
import type { FightSide } from "@/lib/fight/fight-run";
import { isShowing, notifyTool } from "@/lib/tool-notifications";

export type BuildSearchFighter = Pick<EquipmentSet, "profession" | "level">;

type BuildSearchJob = {
  readonly side: FightSide;
  readonly against: BuildRival;
  readonly searched: BuildSearchFighter;
  readonly rival: BuildSearchFighter | null;
  readonly settings: BuildSettings;
  readonly inputs: string;
  readonly summary: string;
};

export type BuildSearchEntry = BuildSearchJob & {
  readonly id: string;
  readonly startedAt: number;
} & (
    | { readonly status: "running"; readonly progress: BuildRunProgress | null }
    | {
        readonly status: "done";
        readonly run: BuildRun;
        readonly isApplied: boolean;
      }
    | { readonly status: "failed"; readonly reason?: "noItems" }
  );

type FinishedBuildSearch = Exclude<BuildSearchEntry, { status: "running" }>;

type BuildSearchTask = (context: {
  readonly signal: AbortSignal;
  readonly onProgress: (progress: BuildRunProgress) => void;
}) => Promise<BuildRun | BuildSearchFailure>;

type BuildSearchState = {
  readonly entries: readonly BuildSearchEntry[];
  readonly settings: BuildSettings | null;
  readonly changeSettings: (settings: BuildSettings) => void;
  readonly start: (job: BuildSearchJob, task: BuildSearchTask) => string | null;
  readonly cancel: () => void;
  readonly markApplied: (id: string, isApplied: boolean) => void;
  readonly dismiss: (id: string) => void;
};

type StoredBuildSearches = {
  readonly entries: readonly FinishedBuildSearch[];
  readonly settings: BuildSettings | null;
};

const SETTINGS_KEY = "lootlog-wiki-build-settings";

const readSettings = (): BuildSettings | null => {
  try {
    const stored = localStorage.getItem(SETTINGS_KEY);

    return stored === null ? null : completeBuildSettings(JSON.parse(stored));
  } catch {
    return null;
  }
};

let writtenSettings: BuildSettings | null = null;

const writeSettings = (settings: BuildSettings | null) => {
  if (settings === null || settings === writtenSettings) return;

  writtenSettings = settings;

  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {}
};

const DATABASE_NAME = "lootlog-wiki-build-searches";

const STORE_NAME = "searches";

const BUILD_SEARCH_FORMAT = 1;

export const runningSearch = (entries: readonly BuildSearchEntry[]) =>
  entries.find((entry) => entry.status === "running");

const isFinished = (entry: BuildSearchEntry): entry is FinishedBuildSearch =>
  entry.status !== "running";

const settle = <Result>(request: IDBRequest<Result>) =>
  new Promise<Result>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

let database: Promise<IDBDatabase> | null = null;

const openDatabase = () => {
  database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, BUILD_SEARCH_FORMAT);

    request.onupgradeneeded = () => {
      const opened = request.result;

      if (opened.objectStoreNames.contains(STORE_NAME)) {
        opened.deleteObjectStore(STORE_NAME);
      }

      opened.createObjectStore(STORE_NAME, { keyPath: "id" });
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  return database;
};

const inStore = async <Result>(
  mode: IDBTransactionMode,
  request: (store: IDBObjectStore) => IDBRequest<Result>,
) => {
  const opened = await openDatabase();

  return settle(
    request(opened.transaction(STORE_NAME, mode).objectStore(STORE_NAME)),
  );
};

const writtenSearches = new Map<string, FinishedBuildSearch>();

const ignoreStorageFailure = () => undefined;

const buildSearchStorage: PersistStorage<StoredBuildSearches> = {
  getItem: async () => {
    if (typeof indexedDB === "undefined") return null;

    const stored = await inStore<FinishedBuildSearch[]>("readonly", (store) =>
      store.getAll(),
    ).catch((): FinishedBuildSearch[] => []);

    for (const search of stored) writtenSearches.set(search.id, search);

    writtenSettings = readSettings();

    return {
      state: {
        entries: orderBy(stored, ["startedAt"], ["desc"]),
        settings: writtenSettings,
      },
      version: BUILD_SEARCH_FORMAT,
    };
  },
  setItem: (_name, { state }) => {
    writeSettings(state.settings);

    const finished = new Map(state.entries.map((entry) => [entry.id, entry]));

    for (const [id, search] of finished) {
      if (writtenSearches.get(id) !== search) {
        writtenSearches.set(id, search);
        void inStore("readwrite", (store) => store.put(search)).catch(
          ignoreStorageFailure,
        );
      }
    }

    for (const id of writtenSearches.keys()) {
      if (!finished.has(id)) {
        writtenSearches.delete(id);
        void inStore("readwrite", (store) => store.delete(id)).catch(
          ignoreStorageFailure,
        );
      }
    }
  },
  removeItem: () => {
    writtenSearches.clear();
    void inStore("readwrite", (store) => store.clear()).catch(
      ignoreStorageFailure,
    );
  },
};

let running: AbortController | null = null;

const confirmLeavingSearch = (event: BeforeUnloadEvent) =>
  event.preventDefault();

export const useBuildSearchStore = create<BuildSearchState>()(
  persist(
    (set) => {
      const change = (
        id: string,
        update: (entry: BuildSearchEntry) => BuildSearchEntry | null,
      ) =>
        set(({ entries }) => ({
          entries: entries.flatMap((entry) => {
            if (entry.id !== id) return [entry];

            const next = update(entry);

            return next ? [next] : [];
          }),
        }));

      return {
        entries: [],
        settings: null,
        changeSettings: (settings) => set({ settings }),
        start: (job, task) => {
          if (running) return null;

          const controller = new AbortController();
          const id = crypto.randomUUID();

          running = controller;
          window.addEventListener("beforeunload", confirmLeavingSearch);

          set(({ entries }) => ({
            entries: [
              {
                ...job,
                id,
                startedAt: Date.now(),
                status: "running" as const,
                progress: null,
              },
              ...entries,
            ],
          }));

          void task({
            signal: controller.signal,
            onProgress: (progress) =>
              change(id, (entry) =>
                entry.status === "running" ? { ...entry, progress } : entry,
              ),
          })
            .catch(() => "failed" as const)
            .then((found) => {
              running = null;
              window.removeEventListener("beforeunload", confirmLeavingSearch);

              if (found !== "aborted") {
                notifyTool(
                  {
                    kind: "buildFinder",
                    status:
                      found === "failed" || found === "noItems"
                        ? "failed"
                        : "done",
                    runId: id,
                  },
                  {
                    isSeen: isShowing(`/simulator/build-finder/results/${id}`),
                  },
                );
              }

              change(id, (entry) =>
                found === "aborted"
                  ? null
                  : found === "failed"
                    ? { ...entry, status: "failed" }
                    : found === "noItems"
                      ? { ...entry, status: "failed", reason: "noItems" }
                      : {
                          ...entry,
                          status: "done",
                          run: found,
                          isApplied: false,
                        },
              );
            });

          return id;
        },
        cancel: () => running?.abort(),
        markApplied: (id, isApplied) =>
          change(id, (entry) =>
            entry.status === "done" ? { ...entry, isApplied } : entry,
          ),
        dismiss: (id) => change(id, () => null),
      };
    },
    {
      name: DATABASE_NAME,
      storage: buildSearchStorage,
      version: BUILD_SEARCH_FORMAT,
      partialize: ({ entries, settings }) => ({
        entries: entries.filter(isFinished),
        settings,
      }),
    },
  ),
);
