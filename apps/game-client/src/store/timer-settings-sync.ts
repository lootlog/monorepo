import { isEqual, isString, pick } from "es-toolkit";
import {
  isSettingsRecord,
  type SettingsJsonRecord,
} from "@lootlog/domain/settings-paths";
import { enqueueSettingsPatch } from "@/lib/settings-persistence/settings-patch-client";
import { queryClient } from "@/lib/query-client";
import type {
  CustomTimerList,
  UpdateTimerSettingsPayload,
} from "@lootlog/schema/timer-settings";

const APPEARANCE_FIELDS = [
  "displayConfig",
  "customColors",
  "timersColors",
  "defaultColorNames",
  "overriddenDefaultColors",
] as const;

const BEHAVIOR_FIELDS = [
  "generalConfig",
  "alwaysVisibleExpiredTimers",
  "timerFiltersEnabled",
  "colorFiltersEnabled",
  "timersSortOrder",
] as const;

export const GLOBAL_TIMER_SETTINGS_KEY = "global";

const hasTimersQueryKey = (queryKey: readonly unknown[]) =>
  isString(queryKey[0]) && queryKey[0].startsWith("/timers");

const invalidateTimerLists = () =>
  void queryClient.invalidateQueries({
    predicate: ({ queryKey }) => hasTimersQueryKey(queryKey),
  });

type TimerMap = Record<string, SettingsJsonRecord[string] | undefined>;

const changedFields = (
  current: TimerMap,
  previous: TimerMap,
): SettingsJsonRecord => {
  const changes: SettingsJsonRecord = {};

  for (const [key, value] of Object.entries(current)) {
    const before = previous[key];

    if (value === undefined || value === before) continue;

    if (isSettingsRecord(value) && isSettingsRecord(before)) {
      const fields = changedFields(value, before);

      if (Object.keys(fields).length) changes[key] = fields;
    } else if (!Array.isArray(value) || !isEqual(value, before)) {
      changes[key] = value;
    }
  }

  return changes;
};

const syncTimerAppearance = (
  payload: UpdateTimerSettingsPayload,
  previous: UpdateTimerSettingsPayload,
) => {
  const appearance: SettingsJsonRecord = {};
  const unset: string[] = [];

  for (const field of APPEARANCE_FIELDS) {
    const value: TimerMap | undefined = payload[field];

    if (value === undefined) continue;

    const before = previous[field] ?? {};
    const changes = changedFields(value, before);

    for (const [key, oldValue] of Object.entries(before)) {
      if (oldValue !== undefined && value[key] === undefined) {
        unset.push(`timers.${field}.${key}`);
      }
    }

    if (Object.keys(changes).length) appearance[field] = changes;
  }

  const hidden = payload.hiddenDefaultColors;

  if (hidden && !isEqual(hidden, previous.hiddenDefaultColors)) {
    appearance.hiddenDefaultColors = hidden;
  }

  if (Object.keys(appearance).length > 0 || unset.length > 0) {
    enqueueSettingsPatch({
      domain: "appearance",
      set: Object.keys(appearance).length > 0 ? { timers: appearance } : {},
      unset,
      previousLists: hidden && {
        "timers.hiddenDefaultColors": previous.hiddenDefaultColors ?? [],
      },
    });
  }
};

export const syncTimerSettings = (
  payload: UpdateTimerSettingsPayload,
  previous: UpdateTimerSettingsPayload,
) => {
  syncTimerAppearance(payload, previous);

  const behavior = changedFields(
    pick(payload, BEHAVIOR_FIELDS),
    pick(previous, BEHAVIOR_FIELDS),
  );

  if (!Object.keys(behavior).length) return;

  const previousLists: Record<string, readonly string[]> = {};

  if (isSettingsRecord(behavior.alwaysVisibleExpiredTimers)) {
    for (const world of Object.keys(behavior.alwaysVisibleExpiredTimers)) {
      previousLists[`alwaysVisibleExpiredTimers.${world}`] =
        previous.alwaysVisibleExpiredTimers?.[world] ?? [];
    }
  }

  enqueueSettingsPatch({
    domain: "timers",
    set: behavior,
    previousLists,
    afterSave: invalidateTimerLists,
  });
};

export const syncGuildTimerList = (
  settingsKey: string,
  field: "hiddenTimers" | "pinnedTimers",
  timerIds: string[],
  previous: string[],
) =>
  enqueueSettingsPatch({
    domain: "timers",
    set: { [field]: timerIds },
    previousLists: { [field]: previous },
    ...(settingsKey !== GLOBAL_TIMER_SETTINGS_KEY && {
      scopeType: "GUILD",
      guildId: settingsKey,
    }),
  });

export const syncCustomList = (
  id: string,
  list: CustomTimerList | undefined,
  previous: CustomTimerList | undefined,
) => {
  if (!list) {
    return enqueueSettingsPatch({
      domain: "timers",
      unset: [`customLists.${id}`],
    });
  }

  const changes = changedFields(list, previous ?? {});

  if (!Object.keys(changes).length) return false;

  return enqueueSettingsPatch({
    domain: "timers",
    set: { customLists: { [id]: changes } },
    previousLists:
      previous && changes.npcNames
        ? { [`customLists.${id}.npcNames`]: previous.npcNames }
        : undefined,
  });
};
