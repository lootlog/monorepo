import { queryOptions } from "@tanstack/react-query";
import { isEqual } from "es-toolkit";
import { Schema } from "effect";
import {
  GuildSettingsDocumentsResponseSchema,
  SettingsDocumentsResponseSchema,
  SETTINGS_DOMAINS,
  type SettingsDomain,
} from "@lootlog/schema/settings-documents";
import {
  SETTINGS_CATALOG,
  type ServerSettingsCatalogKey,
  type SettingsCatalogValue,
  type SettingsFieldDefinition,
} from "@lootlog/domain/settings-documents";
import {
  collectLeafPaths,
  type SettingsJsonRecord,
  getPath,
  setPath,
  unsetPath,
} from "@lootlog/domain/settings-paths";
import {
  getGetGuildPreferencesQueryKey,
  getGetPreferencesQueryKey,
  type PatchSettingsDocumentsDtoOperationsItem,
  type GetGuildPreferencesParams,
  type GetPreferencesParams,
} from "@lootlog/client/main";

const settingsDocumentsSchema = Schema.toEncoded(
  SettingsDocumentsResponseSchema,
);

export type SettingsDocuments = typeof settingsDocumentsSchema.Type;

export const decodeSettingsDocuments = Schema.decodeUnknownSync(
  settingsDocumentsSchema,
);

const guildSettingsDocumentsSchema = Schema.toEncoded(
  GuildSettingsDocumentsResponseSchema,
);

export type GuildSettingsDocuments = typeof guildSettingsDocumentsSchema.Type;

export const decodeGuildSettingsDocuments = Schema.decodeUnknownSync(
  guildSettingsDocumentsSchema,
);

export type SettingsScopeType =
  PatchSettingsDocumentsDtoOperationsItem["scope"]["type"];

export type SettingsScope = PatchSettingsDocumentsDtoOperationsItem["scope"];

export type SettingsValueSource = "DEFAULT" | SettingsScope;

export type SettingsOperation = {
  domain: SettingsDomain;
  scope: SettingsScope;
  set: SettingsJsonRecord;
  unset: string[];
  guard?: {
    updatedAt: string | null;
    onlyIfDefault: boolean;
    lists: Record<string, readonly SettingsJsonRecord[string][]>;
    existingEntries: string[];
  };
};

export type SettingsDocumentsContext = {
  gameAccountId?: string;
  characterId?: string;
};

const ALL_SETTINGS_DOMAINS = SETTINGS_DOMAINS.join(",");

export const getSettingsDocumentsParams = (
  context: SettingsDocumentsContext,
): GetPreferencesParams => {
  const params: GetPreferencesParams = {
    domains: ALL_SETTINGS_DOMAINS,
  };

  if (context.gameAccountId) {
    params.gameAccountId = context.gameAccountId;

    if (context.characterId) params.characterId = context.characterId;
  }

  return params;
};

export const getSettingsDocumentsQueryKey = (
  context: SettingsDocumentsContext,
) =>
  queryOptions<SettingsDocuments>({
    queryKey: getGetPreferencesQueryKey(getSettingsDocumentsParams(context)),
  }).queryKey;

export const getGuildTimersDocumentsParams = (
  guildIds: readonly string[],
): GetGuildPreferencesParams => ({
  domains: "timers",
  guildIds: [...new Set(guildIds)].sort().join(","),
});

export const getGuildTimersDocumentsQueryKey = (guildIds: readonly string[]) =>
  queryOptions<GuildSettingsDocuments>({
    queryKey: getGetGuildPreferencesQueryKey(
      getGuildTimersDocumentsParams(guildIds),
    ),
  }).queryKey;

export const GUILD_TIMERS_DOCUMENTS_QUERY_KEY_PREFIX =
  getGetGuildPreferencesQueryKey();

export const splitSettingsPath = (key: string) => {
  const separatorIndex = key.indexOf(".");
  const prefix = key.slice(0, separatorIndex);
  const domain = SETTINGS_DOMAINS.find((candidate) => candidate === prefix);

  if (!domain || separatorIndex < 0)
    throw new Error(`Unknown settings domain in ${key}`);

  return { domain, field: key.slice(separatorIndex + 1) };
};

export type SettingsKeyParts<TKey extends ServerSettingsCatalogKey> =
  TKey extends `${infer TDomain extends SettingsDomain}.${infer TField}`
    ? { domain: TDomain; field: TField }
    : never;

const matchesSettingsKey = <TKey extends ServerSettingsCatalogKey>(
  parts: ReturnType<typeof splitSettingsPath>,
  key: TKey,
): parts is SettingsKeyParts<TKey> => `${parts.domain}.${parts.field}` === key;

export const splitSettingsKey = <TKey extends ServerSettingsCatalogKey>(
  key: TKey,
): SettingsKeyParts<TKey> => {
  const parts = splitSettingsPath(key);

  if (!matchesSettingsKey(parts, key))
    throw new Error(`Invalid setting: ${key}`);

  return parts;
};

const getFieldDefinition = (
  domain: SettingsDomain,
  field: string,
):
  | SettingsFieldDefinition<SettingsCatalogValue<ServerSettingsCatalogKey>>
  | undefined => {
  const fields: Readonly<
    Record<
      string,
      | SettingsFieldDefinition<SettingsCatalogValue<ServerSettingsCatalogKey>>
      | undefined
    >
  > = SETTINGS_CATALOG[domain].fields;

  return fields[field];
};

export const getDefaultSettingsScopeType = (
  key: ServerSettingsCatalogKey,
): SettingsScopeType => {
  const { domain, field } = splitSettingsKey(key);
  const scopes = getFieldDefinition(domain, field)?.scopes ?? ["USER"];

  if (scopes.includes("CHARACTER")) return "CHARACTER";

  if (scopes.includes("GAME_ACCOUNT")) return "GAME_ACCOUNT";

  return "USER";
};

export const selectSettingsDomain = (
  documents: SettingsDocuments | undefined,
  domain: SettingsDomain,
) => documents?.domains[domain];

export const selectSettingsValue = <TKey extends ServerSettingsCatalogKey>(
  documents: SettingsDocuments | undefined,
  key: TKey,
): SettingsCatalogValue<TKey> => {
  const { domain, field } = splitSettingsKey(key);
  const definition = getFieldDefinition(domain, field);

  if (!definition) throw new Error(`Unknown setting: ${key}`);

  const isValid = (value: unknown): value is SettingsCatalogValue<TKey> =>
    definition.isValid(value);

  const effective = selectSettingsDomain(documents, domain)?.effective;
  const value = effective ? getPath(effective, field) : undefined;

  if (value !== undefined && isValid(value)) return value;

  const fallback = definition.defaultValue;

  if (!isValid(fallback))
    throw new Error(`Invalid default for setting: ${key}`);

  return structuredClone(fallback);
};

export const getSettingsDefaultValue = <TKey extends ServerSettingsCatalogKey>(
  key: TKey,
) => selectSettingsValue(undefined, key);

export const selectSettingsSource = (
  documents: SettingsDocuments | undefined,
  key: ServerSettingsCatalogKey,
): SettingsValueSource | undefined => {
  const { domain, field } = splitSettingsKey(key);

  return selectSettingsDomain(documents, domain)?.sources[field];
};

export const hasStoredSettingsValue = (
  documents: SettingsDocuments | undefined,
  key: ServerSettingsCatalogKey,
) => {
  const source = selectSettingsSource(documents, key);

  return source !== undefined && source !== "DEFAULT";
};

export const getFieldPathForLeaf = (domain: SettingsDomain, path: string) => {
  const fields = SETTINGS_CATALOG[domain].fields;
  let candidate = path;

  while (candidate) {
    if (candidate in fields) return candidate;
    const separatorIndex = candidate.lastIndexOf(".");

    if (separatorIndex === -1) return undefined;
    candidate = candidate.slice(0, separatorIndex);
  }

  return undefined;
};

export const applySettingsOperation = (
  documents: SettingsDocuments | undefined,
  operation: SettingsOperation,
): SettingsDocuments | undefined => {
  const resolution = selectSettingsDomain(documents, operation.domain);

  if (!documents || !resolution) return documents;
  const effective = structuredClone(resolution.effective);
  const sources = { ...resolution.sources };

  for (const { path, value } of collectLeafPaths(operation.set)) {
    setPath(effective, path, value);
    const fieldPath = getFieldPathForLeaf(operation.domain, path);

    if (fieldPath) sources[fieldPath] = operation.scope;
  }

  for (const path of operation.unset) {
    unsetPath(effective, path);
    const fieldPath = getFieldPathForLeaf(operation.domain, path);

    if (fieldPath && getPath(effective, fieldPath) === undefined) {
      const definition = getFieldDefinition(operation.domain, fieldPath);

      if (definition) {
        setPath(effective, fieldPath, definition.defaultValue);
      }

      sources[fieldPath] = "DEFAULT";
    }
  }

  return {
    ...documents,
    domains: {
      ...documents.domains,
      [operation.domain]: { ...resolution, effective, sources },
    },
  };
};

export const applyGuildSettingsOperation = (
  documents: GuildSettingsDocuments | undefined,
  operation: SettingsOperation,
): GuildSettingsDocuments | undefined => {
  const current = documents?.guilds[operation.scope.id];

  if (!documents || !current) return documents;

  const next = applySettingsOperation(current, operation) ?? current;

  return next === current
    ? documents
    : { guilds: { ...documents.guilds, [operation.scope.id]: next } };
};

export const mergeSettingsDocuments = (
  current: SettingsDocuments | undefined,
  incoming: SettingsDocuments,
): SettingsDocuments | undefined =>
  current
    ? { ...current, domains: { ...current.domains, ...incoming.domains } }
    : current;

export const memoizeByDocuments = <TResult>(
  project: (documents: SettingsDocuments) => TResult,
) => {
  const cache = new WeakMap<SettingsDocuments, { value: TResult }>();

  return (documents: SettingsDocuments): TResult => {
    const cached = cache.get(documents);

    if (cached) return cached.value;

    const result = project(documents);
    cache.set(documents, { value: result });

    return result;
  };
};

export const areSettingsValuesEqual = (
  left: SettingsCatalogValue<ServerSettingsCatalogKey> | undefined,
  right: SettingsCatalogValue<ServerSettingsCatalogKey> | undefined,
) => left === right || isEqual(left, right);
