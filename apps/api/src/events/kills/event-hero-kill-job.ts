import type {
  EventHeroKillJobData,
  SerializedKillTimerData,
} from "#src/events/kills/check-event-hero-kill-params";
import type { KillTimerData } from "#src/events/respawn/kill-timer-data";

export const EVENT_HERO_KILL_JOB_NAME = "process-event-hero-kill";

const MANUAL_CLOSE_SUFFIX = "manual";

const TIMER_UPDATE_SUFFIX = "timer";

const JOB_ID_SEPARATOR = "-";

interface EventHeroKillKeyData {
  guildId: string;
  world: string;
  npcId: number;
  windowKey: string;
  isManualClose: boolean;
}

function sanitizeJobIdPart(value: string | number): string {
  return String(value).replaceAll(":", "_");
}

function getEventHeroKillMode(isManualClose: boolean): string {
  return isManualClose ? MANUAL_CLOSE_SUFFIX : TIMER_UPDATE_SUFFIX;
}

function buildEventHeroKillDedupKeyValue(
  data: EventHeroKillKeyData,
  heroId?: string,
): string {
  const dedupKeySegments = [
    "event",
    "hero",
    "kill",
    "dedup",
    data.guildId,
    data.world,
    data.npcId,
    ...(heroId ? [heroId] : []),
    data.windowKey,
    getEventHeroKillMode(data.isManualClose),
  ];

  return dedupKeySegments.join(":");
}

function parseDate(value: string, field: string): Date {
  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid ${field} in event hero kill job payload`);
  }

  return parsed;
}

function toOptionalDate(value: string | null, field: string): Date | null {
  if (!value) {
    return null;
  }

  return parseDate(value, field);
}

function serializeKillTimerData(
  timerData: KillTimerData,
): SerializedKillTimerData {
  return {
    ...(timerData.killedAt && { killedAt: timerData.killedAt.toISOString() }),
    minSpawnTime: timerData.minSpawnTime.toISOString(),
    maxSpawnTime: timerData.maxSpawnTime.toISOString(),
    memberId: timerData.memberId,
    previousMinSpawnTime: timerData.previousMinSpawnTime?.toISOString() ?? null,
    previousMaxSpawnTime: timerData.previousMaxSpawnTime?.toISOString() ?? null,
    windowOpenedAt: timerData.windowOpenedAt?.toISOString() ?? null,
  };
}

export function deserializeKillTimerData(
  timerData: SerializedKillTimerData,
): KillTimerData {
  return {
    ...(timerData.killedAt && {
      killedAt: parseDate(timerData.killedAt, "killedAt"),
    }),
    minSpawnTime: parseDate(timerData.minSpawnTime, "minSpawnTime"),
    maxSpawnTime: parseDate(timerData.maxSpawnTime, "maxSpawnTime"),
    memberId: timerData.memberId,
    previousMinSpawnTime: toOptionalDate(
      timerData.previousMinSpawnTime,
      "previousMinSpawnTime",
    ),
    previousMaxSpawnTime: toOptionalDate(
      timerData.previousMaxSpawnTime,
      "previousMaxSpawnTime",
    ),
    windowOpenedAt: toOptionalDate(timerData.windowOpenedAt, "windowOpenedAt"),
  };
}

export function getEventHeroKillWindowKey(
  timerData: Pick<
    KillTimerData,
    "windowOpenedAt" | "previousMinSpawnTime" | "minSpawnTime"
  >,
): string {
  const windowDate =
    timerData.windowOpenedAt ??
    timerData.previousMinSpawnTime ??
    timerData.minSpawnTime;

  return String(windowDate.getTime());
}

export function buildEventHeroKillJobId(data: {
  guildId: string;
  world: string;
  npcId: number;
  windowKey: string;
  isManualClose: boolean;
}): string {
  const parts = [
    "event",
    "hero",
    "kill",
    data.guildId,
    data.world,
    data.npcId,
    data.windowKey,
    getEventHeroKillMode(data.isManualClose),
  ];

  return parts.map(sanitizeJobIdPart).join(JOB_ID_SEPARATOR);
}

export function buildEventHeroKillDedupKey(data: EventHeroKillKeyData): string {
  return buildEventHeroKillDedupKeyValue(data);
}

export function buildEventHeroKillHeroDedupKey(
  data: EventHeroKillKeyData & {
    heroId: string;
  },
): string {
  return buildEventHeroKillDedupKeyValue(data, data.heroId);
}

export function buildEventHeroKillRecentDedupKey(
  data: Pick<EventHeroKillKeyData, "guildId" | "world" | "npcId">,
): string {
  return [
    "event",
    "hero",
    "kill",
    "recent",
    data.guildId,
    data.world,
    data.npcId,
    TIMER_UPDATE_SUFFIX,
  ].join(":");
}

export function createEventHeroKillJobData(
  params: {
    guildId: string;
    world: string;
    npcId: number;
    npcName: string;
    npcIcon: string;
    npcLvl?: number;
    timerData: KillTimerData;
  },
  isManualClose = false,
): EventHeroKillJobData {
  return {
    ...params,
    timerData: serializeKillTimerData(params.timerData),
    isManualClose,
  };
}
