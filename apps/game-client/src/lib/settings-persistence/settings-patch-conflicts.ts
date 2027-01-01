import { isEqual } from "es-toolkit";
import { getApiErrorStatus } from "@lootlog/client/transport";
import {
  getPreferences,
  patchPreferences,
  type SettingsDocumentsContextDto,
} from "@lootlog/client/main";
import {
  collectLeafPaths,
  getPath,
  isSettingsRecord,
  setPath,
  type SettingsJsonRecord,
} from "@lootlog/domain/settings-paths";
import {
  applySettingsOperation,
  decodeSettingsDocuments,
  getFieldPathForLeaf,
  type SettingsDocuments,
  type SettingsOperation,
} from "./settings-documents";

type List = readonly SettingsJsonRecord[string][];

const readVersion = (
  documents: SettingsDocuments | undefined,
  { domain, scope }: SettingsOperation,
) =>
  documents?.domains[domain]?.layers.find(
    (layer) => layer.scope.type === scope.type && layer.scope.id === scope.id,
  )?.updatedAt ?? null;

const itemKey = (item: List[number]) =>
  isSettingsRecord(item) ? (item.discordId ?? item.npcKey ?? item) : item;

const mergeList = (before: List, edited: List, latest: List) => {
  const original = new Set(before.map(itemKey));
  const selected = new Set(edited.map(itemKey));
  const result = new Map(latest.map((item) => [itemKey(item), item]));

  for (const key of original) if (!selected.has(key)) result.delete(key);

  for (const item of edited)
    if (!original.has(itemKey(item))) result.set(itemKey(item), item);

  return [...result.values()];
};

const removedColorIds = ({ set, unset }: SettingsOperation) => {
  const hidden = getPath(set, "timers.hiddenDefaultColors");
  const prefix = "timers.customColors.";
  const colors = new Set(Array.isArray(hidden) ? hidden : []);

  for (const path of unset)
    if (path.startsWith(prefix)) colors.add(path.slice(prefix.length));

  return colors;
};

const colorAssignment = (path: string) =>
  path.startsWith("timers.timersColors.");

const guardSharedEdit = (
  operation: SettingsOperation,
  effective: SettingsJsonRecord,
  previousLists: Record<string, readonly string[]>,
) => {
  let set = operation.set;
  const lists: Record<string, List> = {};
  const existingEntries = new Set<string>();

  for (const { path, value } of collectLeafPaths(set)) {
    if (Array.isArray(value)) {
      const current = getPath(effective, path);
      const previous = previousLists[path];

      if (previous && Array.isArray(current) && !isEqual(previous, current)) {
        if (set === operation.set) set = structuredClone(set);
        setPath(set, path, mergeList(previous, value, current));
      }

      lists[path] = Array.isArray(current) ? current : (previous ?? []);
    }

    const entry =
      /^(?:customLists|timers\.(?:customColors|overriddenDefaultColors))\.[^.]+(?=\.)/.exec(
        path,
      )?.[0];

    if (entry && getPath(effective, entry) !== undefined)
      existingEntries.add(entry);
  }

  const cleaningColors =
    operation.unset.some(colorAssignment) &&
    removedColorIds(operation).size > 0;

  if (!Object.keys(lists).length && !existingEntries.size && !cleaningColors)
    return undefined;

  return { set, lists, existingEntries: [...existingEntries] };
};

export const guardSettingsEdit = (
  operation: SettingsOperation,
  documents: SettingsDocuments | undefined,
  previousLists: Record<string, readonly string[]> = {},
  onlyIfDefault = false,
): SettingsOperation => {
  const { domain, scope } = operation;

  if (!onlyIfDefault && scope.type !== "USER" && scope.type !== "GUILD")
    return operation;

  const edit = onlyIfDefault
    ? { set: operation.set, lists: {}, existingEntries: [] }
    : guardSharedEdit(
        operation,
        documents?.domains[domain]?.effective ?? {},
        previousLists,
      );

  if (!edit) return operation;
  const { set, ...guard } = edit;

  return {
    ...operation,
    set,
    guard: {
      ...guard,
      updatedAt: readVersion(documents, operation),
      onlyIfDefault,
    },
  };
};

const rebase = (
  operation: SettingsOperation,
  latest: SettingsDocuments,
): SettingsOperation[] => {
  const { domain, guard } = operation;

  if (!guard) return [operation];
  const resolution = latest.domains[domain];

  if (!resolution) throw new Error(`Missing settings for ${domain}`);
  const set: SettingsJsonRecord = {};

  for (const { path, value } of collectLeafPaths(operation.set)) {
    const field = getFieldPathForLeaf(domain, path);

    if (
      guard.onlyIfDefault &&
      (!field || resolution.sources[field] !== "DEFAULT")
    )
      continue;

    if (
      guard.existingEntries.some(
        (entry) =>
          path.startsWith(`${entry}.`) &&
          getPath(resolution.effective, entry) === undefined,
      )
    )
      continue;
    const before = guard.lists[path];
    const current = getPath(resolution.effective, path);
    setPath(
      set,
      path,
      before && Array.isArray(value)
        ? mergeList(before, value, Array.isArray(current) ? current : [])
        : value,
    );
  }

  const colors = removedColorIds(operation);

  const unset = operation.unset.filter(
    (path) =>
      !colors.size ||
      !colorAssignment(path) ||
      colors.has(getPath(resolution.effective, path)),
  );

  if (!Object.keys(set).length && !unset.length) return [];

  return [
    {
      ...operation,
      set,
      unset,
      guard: { ...guard, updatedAt: readVersion(latest, operation) },
    },
  ];
};

export const projectPendingEdit = (
  documents: SettingsDocuments,
  operation: SettingsOperation,
) => {
  if (!documents.domains[operation.domain]) return documents;
  const [edit] = rebase(operation, documents);

  return edit
    ? (applySettingsOperation(documents, edit) ?? documents)
    : documents;
};

export const sendSettingsEdits = async (
  operations: SettingsOperation[],
  context: SettingsDocumentsContextDto | undefined,
  options: { keepalive?: boolean },
) => {
  const send = async (edits: SettingsOperation[]) =>
    decodeSettingsDocuments(
      await patchPreferences(
        {
          operations: edits.map(({ guard, ...operation }) => ({
            ...operation,
            ...(guard && { expectedUpdatedAt: guard.updatedAt }),
          })),
          context,
        },
        options,
      ),
    );

  try {
    return await send(operations);
  } catch (error) {
    if (
      getApiErrorStatus(error) !== 409 ||
      !operations.some((operation) => operation.guard)
    )
      throw error;

    const domains = [
      ...new Set(operations.map((operation) => operation.domain)),
    ].join(",");

    const latest = decodeSettingsDocuments(
      await getPreferences({ domains, ...context }, options),
    );

    const edits = operations.flatMap((operation) => rebase(operation, latest));

    if (!edits.length) return latest;
    const saved = await send(edits);

    return { domains: { ...latest.domains, ...saved.domains } };
  }
};
