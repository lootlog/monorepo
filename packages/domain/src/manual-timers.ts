import {
  DEFAULT_RESPAWN_RANDOMNESS,
  spawnWindowFromRespawn,
} from "./timers.js";

const SECONDS_IN_HOUR = 3600;

const SECONDS_IN_MINUTE = 60;

export const fiveMinutesAgo = () =>
  new Date(Date.now() - 5 * SECONDS_IN_MINUTE * 1000);

const DURATION_PATTERN = /^(?:(\d+)\s*h\s*)?(?:(\d+)\s*m\s*)?(?:(\d+)\s*s)?$/i;

export const MANUAL_TIMER_MAX_DURATION_SECONDS = 300 * SECONDS_IN_HOUR;

export const MANUAL_TIMER_NAME_MAX_LENGTH = 50;

export const MANUAL_TIMER_MIN_LEVEL = 1;

export const MANUAL_TIMER_MAX_LEVEL = 500;

export const MANUAL_TIMER_NPC_TYPES = [
  "ELITE2",
  "ELITE3",
  "HERO",
  "EVENT_HERO",
  "TITAN",
] as const;

export type ManualTimerNpcType = (typeof MANUAL_TIMER_NPC_TYPES)[number];

export const resolveManualTimerNpcType = (
  value: string | null | undefined,
): ManualTimerNpcType | "" =>
  MANUAL_TIMER_NPC_TYPES.find((npcType) => npcType === value) ?? "";

export const parseTimerDuration = (input: string): number => {
  const match = input.trim().match(DURATION_PATTERN);

  if (!match) return 0;

  const [, hours = "0", minutes = "0", seconds = "0"] = match;

  return Math.min(
    Number(hours) * SECONDS_IN_HOUR +
      Number(minutes) * SECONDS_IN_MINUTE +
      Number(seconds),
    MANUAL_TIMER_MAX_DURATION_SECONDS,
  );
};

export const formatTimerDuration = (seconds: number): string => {
  const hours = Math.floor(seconds / SECONDS_IN_HOUR);
  const minutes = Math.floor((seconds % SECONDS_IN_HOUR) / SECONDS_IN_MINUTE);

  return `${hours}h ${minutes}m ${seconds % SECONDS_IN_MINUTE}s`;
};

export type ManualTimerRespawnSource = {
  readonly latestRespBaseSeconds?: number | null;
  readonly latestRespawnRandomness?: number | null;
};

const manualTimerRespawnSeconds = ({
  latestRespBaseSeconds,
  latestRespawnRandomness,
}: ManualTimerRespawnSource) => {
  const { minOffsetMs, maxOffsetMs } = spawnWindowFromRespawn({
    respBaseSeconds: latestRespBaseSeconds ?? 0,
    respawnRandomness: latestRespawnRandomness ?? DEFAULT_RESPAWN_RANDOMNESS,
  });

  return {
    minSeconds: Math.max(Math.round(minOffsetMs / 1000), 0),
    maxSeconds: Math.round(maxOffsetMs / 1000),
  };
};

export const manualTimerDurationsFromRespawn = (
  npc: ManualTimerRespawnSource,
) => {
  const { minSeconds, maxSeconds } = manualTimerRespawnSeconds(npc);

  return {
    minDuration: formatTimerDuration(minSeconds),
    maxDuration: formatTimerDuration(maxSeconds),
  };
};

export type ManualTimerFormValues = {
  readonly name: string;
  readonly lvl?: string;
  readonly type?: ManualTimerNpcType | "";
  readonly minDuration?: string;
  readonly maxDuration?: string;
  readonly killedAt?: string;
  readonly startDate?: string;
  readonly endDate?: string;
  readonly useDates?: boolean;
};

type ManualTimerFormField = Exclude<
  keyof ManualTimerFormValues,
  "type" | "useDates"
>;

export type ManualTimerFormIssue = {
  readonly field: ManualTimerFormField;
  readonly code:
    | "nameRequired"
    | "nameMax"
    | "lvlRange"
    | "provideRespawnOrDates"
    | "minDurationRequired"
    | "maxDurationRequired"
    | "durationGreaterThanZero"
    | "maxDurationMin"
    | "startDateRequired"
    | "endDateRequired"
    | "endDateAfterStart";
  readonly params?: { readonly min?: number; readonly max?: number };
};

const hasText = (value?: string): value is string =>
  value !== undefined && value.length > 0;

const nameIssues = ({
  name,
}: ManualTimerFormValues): ManualTimerFormIssue[] => {
  if (name.length < 1) return [{ field: "name", code: "nameRequired" }];

  if (name.length > MANUAL_TIMER_NAME_MAX_LENGTH)
    return [
      {
        field: "name",
        code: "nameMax",
        params: { max: MANUAL_TIMER_NAME_MAX_LENGTH },
      },
    ];

  return [];
};

const levelIssues = ({
  lvl,
}: ManualTimerFormValues): ManualTimerFormIssue[] => {
  if (!hasText(lvl)) return [];

  const level = Number(lvl);

  return Number.isInteger(level) &&
    level >= MANUAL_TIMER_MIN_LEVEL &&
    level <= MANUAL_TIMER_MAX_LEVEL
    ? []
    : [
        {
          field: "lvl",
          code: "lvlRange",
          params: { min: MANUAL_TIMER_MIN_LEVEL, max: MANUAL_TIMER_MAX_LEVEL },
        },
      ];
};

const durationIssues = ({
  minDuration,
  maxDuration,
}: ManualTimerFormValues): ManualTimerFormIssue[] => {
  const issues: ManualTimerFormIssue[] = [];

  const minSeconds = hasText(minDuration)
    ? parseTimerDuration(minDuration)
    : undefined;

  if (minSeconds === undefined) {
    issues.push({ field: "minDuration", code: "minDurationRequired" });
  } else if (minSeconds <= 0) {
    issues.push({ field: "minDuration", code: "durationGreaterThanZero" });
  }

  if (!hasText(maxDuration)) {
    issues.push({ field: "maxDuration", code: "maxDurationRequired" });

    return issues;
  }

  const maxSeconds = parseTimerDuration(maxDuration);

  if (maxSeconds <= 0)
    issues.push({ field: "maxDuration", code: "durationGreaterThanZero" });

  if (minSeconds !== undefined && maxSeconds < minSeconds)
    issues.push({ field: "maxDuration", code: "maxDurationMin" });

  return issues;
};

const afterSeconds = (date: string, seconds: number) =>
  new Date(Date.parse(date) + seconds * 1000).toISOString();

const customEnd = (
  { startDate, endDate }: ManualTimerFormValues,
  npc?: ManualTimerRespawnSource,
) => {
  if (hasText(endDate) || !npc || !startDate) return endDate;
  const { maxSeconds } = manualTimerRespawnSeconds(npc);

  return maxSeconds > 0 ? afterSeconds(startDate, maxSeconds) : undefined;
};

const dateIssues = (
  values: ManualTimerFormValues,
  npc?: ManualTimerRespawnSource,
): ManualTimerFormIssue[] => {
  const { startDate } = values;
  const endDate = customEnd(values, npc);
  const issues: ManualTimerFormIssue[] = [];

  if (!hasText(startDate))
    issues.push({ field: "startDate", code: "startDateRequired" });

  if (!hasText(endDate))
    issues.push({ field: "endDate", code: "endDateRequired" });

  if (
    hasText(startDate) &&
    hasText(endDate) &&
    new Date(endDate) <= new Date(startDate)
  )
    issues.push({ field: "endDate", code: "endDateAfterStart" });

  return issues;
};

export const validateManualTimerForm = (
  values: ManualTimerFormValues,
  npc?: ManualTimerRespawnSource,
): ManualTimerFormIssue[] => {
  const issues = [...nameIssues(values), ...levelIssues(values)];

  if (values.useDates !== undefined)
    return [
      ...issues,
      ...(values.useDates ? dateIssues(values, npc) : durationIssues(values)),
    ];

  const usingDurations =
    hasText(values.minDuration) || hasText(values.maxDuration);

  const usingDates = hasText(values.startDate) || hasText(values.endDate);

  if (!usingDurations && !usingDates)
    return [...issues, { field: "minDuration", code: "provideRespawnOrDates" }];

  return [
    ...issues,
    ...(usingDurations ? durationIssues(values) : []),
    ...(usingDates ? dateIssues(values, npc) : []),
  ];
};

export type ManualTimerRequest = {
  name: string;
  lvl?: number;
  prof?: string;
  type?: ManualTimerNpcType;
  minSeconds?: number;
  maxSeconds?: number;
  customMinSpawnTime?: string;
  customMaxSpawnTime?: string;
};

const manualTimerWindow = (
  values: ManualTimerFormValues,
  useDates: boolean,
  npc?: ManualTimerRespawnSource,
) => {
  if (useDates) {
    const end = customEnd(values, npc);

    if (!values.startDate || !end) return {};

    return {
      customMinSpawnTime: new Date(values.startDate).toISOString(),
      customMaxSpawnTime: new Date(end).toISOString(),
    };
  }

  if (!values.minDuration || !values.maxDuration) return {};
  const minSeconds = parseTimerDuration(values.minDuration);
  const maxSeconds = parseTimerDuration(values.maxDuration);

  if (!values.killedAt) return { minSeconds, maxSeconds };

  return {
    customMinSpawnTime: afterSeconds(values.killedAt, minSeconds),
    customMaxSpawnTime: afterSeconds(values.killedAt, maxSeconds),
  };
};

export const buildManualTimerRequest = (
  values: ManualTimerFormValues,
  {
    useDates,
    prof,
    npc,
  }: { useDates: boolean; prof?: string; npc?: ManualTimerRespawnSource },
): ManualTimerRequest => ({
  name: values.name,
  ...(hasText(values.lvl) && { lvl: Number(values.lvl) }),
  ...(prof !== undefined && { prof }),
  ...(values.type && { type: values.type }),
  ...manualTimerWindow(values, useDates, npc),
});
