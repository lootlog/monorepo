import {
  collectLeafPaths,
  pathsOverlap,
  setPath,
  unsetPath,
} from "@lootlog/domain/settings-paths";
import { groupBy, isEqual, uniqWith } from "es-toolkit";
import type { QueryKey } from "@tanstack/react-query";
import type { SettingsOperation } from "./settings-documents";
import type { SettingsSaveStatus } from "./settings-save-status.store";

type QueuedSettingsPatch = {
  operation: SettingsOperation;
  queryKeys: QueryKey[];
  afterSave?: () => void;
};

type SettingsSendOptions = {
  keepalive?: boolean;
};

export type SettingsPatchQueueConfig<TResponse = unknown> = {
  send: (
    operations: SettingsOperation[],
    options: SettingsSendOptions,
  ) => Promise<TResponse>;
  applyOptimistic: (patch: QueuedSettingsPatch) => void;
  applyServerDocuments?: (
    response: TResponse,
    operations: SettingsOperation[],
  ) => boolean;
  reconcile: (queryKeys: QueryKey[]) => Promise<void>;
  onStatus: (status: SettingsSaveStatus) => void;
  onError?: (cause: unknown) => void;
};

export type SettingsPatchQueue = {
  enqueue: (patch: QueuedSettingsPatch) => void;
  flush: (options?: SettingsSendOptions) => Promise<void>;
  retry: () => Promise<void>;
  pendingOperations: (key: QueryKey) => SettingsOperation[];
  reset: () => void;
};

const operationKey = (operation: SettingsOperation) =>
  operation.scope.type === "USER"
    ? `${operation.domain}:USER`
    : `${operation.domain}:${operation.scope.type}:${operation.scope.id}`;

const mergeOperations = (
  current: SettingsOperation,
  incoming: SettingsOperation,
): SettingsOperation | undefined => {
  if (
    Boolean(current.guard?.onlyIfDefault) !==
    Boolean(incoming.guard?.onlyIfDefault)
  )
    return undefined;

  const currentPaths = [
    ...collectLeafPaths(current.set).map(({ path }) => path),
    ...current.unset,
  ];

  const incomingEntries = collectLeafPaths(incoming.set);

  const incomingPaths = [
    ...incomingEntries.map(({ path }) => path),
    ...incoming.unset,
  ];

  if (
    currentPaths.some((currentPath) =>
      incomingPaths.some(
        (incomingPath) =>
          currentPath !== incomingPath &&
          pathsOverlap(currentPath, incomingPath),
      ),
    )
  ) {
    return undefined;
  }

  const set = structuredClone(current.set);
  const unset = new Set(current.unset);

  for (const { path, value } of incomingEntries) {
    setPath(set, path, value);
    unset.delete(path);
  }

  for (const path of incoming.unset) {
    unsetPath(set, path);
    unset.add(path);
  }

  const guard = current.guard ?? incoming.guard;

  return {
    ...(guard && {
      guard: {
        ...guard,
        lists: { ...incoming.guard?.lists, ...current.guard?.lists },
        existingEntries: [
          ...new Set([
            ...(current.guard?.existingEntries ?? []),
            ...(incoming.guard?.existingEntries ?? []),
          ]),
        ],
      },
    }),
    domain: current.domain,
    scope: current.scope.id ? current.scope : incoming.scope,
    set,
    unset: [...unset],
  };
};

const groupIntoBatches = (patches: QueuedSettingsPatch[]) => {
  const { "": userOnly = [], ...batches } = groupBy(patches, ({ operation }) =>
    operation.scope.type === "USER"
      ? ""
      : `${operation.scope.type}:${operation.scope.id}`,
  );

  const grouped = Object.values(batches);

  const [firstBatch, ...otherBatches] = grouped;

  const splitGuild =
    firstBatch?.[0]?.operation.scope.type === "GUILD" &&
    [...userOnly, ...firstBatch].some(({ operation }) => operation.guard);

  const scopedBatches =
    firstBatch && !splitGuild
      ? [[...userOnly, ...firstBatch], ...otherBatches]
      : [userOnly, ...grouped];

  return scopedBatches.flatMap((patches) => {
    const batches: QueuedSettingsPatch[][] = [];
    let batch: QueuedSettingsPatch[] = [];
    const documentKeys = new Set<string>();

    for (const patch of patches) {
      const key = operationKey(patch.operation);

      if (documentKeys.has(key)) {
        batches.push(batch);
        batch = [];
        documentKeys.clear();
      }

      batch.push(patch);
      documentKeys.add(key);
    }

    if (batch.length > 0) batches.push(batch);

    return batches;
  });
};

const DEBOUNCE_MS = 300;

export const createSettingsPatchQueue = <TResponse>(
  config: SettingsPatchQueueConfig<TResponse>,
): SettingsPatchQueue => {
  const pending = new Map<string, QueuedSettingsPatch[]>();
  let retained = new Map<string, QueuedSettingsPatch[]>();
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let inFlight: Promise<void> | null = null;
  let sending: QueuedSettingsPatch[] = [];
  let sendOptions: SettingsSendOptions = {};

  const takePending = () => {
    const patches = [...pending.values()].flat();
    pending.clear();

    return patches;
  };

  const collectQueryKeys = (patches: QueuedSettingsPatch[]) =>
    uniqWith(
      patches.flatMap((patch) => patch.queryKeys),
      isEqual,
    );

  const mergePatches = (
    current: QueuedSettingsPatch[] = [],
    incoming: QueuedSettingsPatch,
  ): QueuedSettingsPatch[] => {
    const latest = current.at(-1);

    const operation =
      latest && mergeOperations(latest.operation, incoming.operation);

    if (!latest || !operation) return [...current, incoming];

    return [
      ...current.slice(0, -1),
      {
        operation,
        queryKeys: collectQueryKeys([latest, incoming]),
        afterSave: () => {
          latest.afterSave?.();
          incoming.afterSave?.();
        },
      },
    ];
  };

  const reapplyPending = () => {
    for (const patches of pending.values()) {
      for (const patch of patches) config.applyOptimistic(patch);
    }
  };

  const reconcile = async (queryKeys: QueryKey[]) => {
    await config.reconcile(queryKeys);
    reapplyPending();
  };

  const sendPatches = async (
    patches: QueuedSettingsPatch[],
    options: SettingsSendOptions,
  ) => {
    if (patches.length === 0) return;
    config.onStatus("saving");

    const batches = groupIntoBatches(patches);
    let confirmedBatches = 0;
    sending = batches.flat();

    try {
      let cacheMatchesServer = true;

      for (const batch of batches) {
        const operations = batch.map((patch) => patch.operation);

        // oxlint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop -- batches apply in order, and a server document can cancel the remaining batches
        const response = await config.send(operations, options);
        confirmedBatches++;
        sending = batches.slice(confirmedBatches).flat();

        if (config.applyServerDocuments?.(response, operations)) {
          for (const patch of sending) {
            config.applyOptimistic(patch);
          }

          reapplyPending();
        } else {
          cacheMatchesServer = false;
        }

        for (const patch of batch) patch.afterSave?.();
      }

      if (!cacheMatchesServer) await reconcile(collectQueryKeys(patches));

      if (pending.size === 0)
        config.onStatus(retained.size > 0 ? "error" : "saved");
    } catch (error) {
      sending = [];
      const queued = takePending();

      const failedPatches = [
        ...batches.slice(confirmedBatches).flat(),
        ...queued,
      ];

      for (const patch of failedPatches) {
        const key = operationKey(patch.operation);
        retained.set(key, mergePatches(retained.get(key), patch));
      }

      config.onError?.(error);
      await reconcile(collectQueryKeys([...patches, ...queued]));
      config.onStatus("error");
    }
  };

  const run = (options: SettingsSendOptions = {}) => {
    if (inFlight) {
      if (options.keepalive) sendOptions.keepalive = true;

      return inFlight;
    }

    sendOptions = { ...options };

    inFlight = (async () => {
      while (pending.size > 0) {
        // oxlint-disable-next-line no-await-in-loop -- patches enqueued during a send go out in the next, ordered round
        await sendPatches(takePending(), sendOptions);
      }
    })().finally(() => {
      inFlight = null;
    });

    return inFlight;
  };

  const schedule = () => {
    if (timeoutId) clearTimeout(timeoutId);

    timeoutId = setTimeout(() => {
      timeoutId = null;
      void run();
    }, DEBOUNCE_MS);
  };

  return {
    pendingOperations: (key) =>
      [...sending, ...[...pending.values()].flat()].flatMap(
        ({ queryKeys, operation }) =>
          queryKeys.some((queryKey) => isEqual(queryKey, key))
            ? [operation]
            : [],
      ),
    enqueue: (patch) => {
      const key = operationKey(patch.operation);
      const existing = pending.get(key) ?? retained.get(key);
      retained.delete(key);
      config.applyOptimistic(patch);
      pending.set(key, mergePatches(existing, patch));
      config.onStatus("saving");
      schedule();
    },
    flush: (options) => {
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }

      return run(options);
    },
    retry: () => {
      for (const [key, patch] of retained) {
        if (!pending.has(key)) pending.set(key, patch);
      }

      retained = new Map();

      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }

      return run();
    },
    reset: () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = null;
      pending.clear();
      sending = [];
      retained = new Map();
      config.onStatus("idle");
    },
  };
};
