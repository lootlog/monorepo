import { maxBy, sum } from "es-toolkit";

const WRAPPED_ARCHETYPES = [
  "legendMagnet",
  "unlucky",
  "pvpTerror",
  "nightHunter",
  "partySoul",
  "workhorse",
  "collector",
  "wanderer",
] as const;

export type WrappedArchetype = (typeof WRAPPED_ARCHETYPES)[number];

const WRAPPED_DAY_PARTS = ["night", "morning", "day", "evening"] as const;

export type WrappedDayPart = (typeof WRAPPED_DAY_PARTS)[number];

export type WrappedArchetypeStats = {
  readonly loots: { readonly total: number; readonly legends: number };
  readonly kills: {
    readonly total: number;
    readonly unluckiestNpc: { readonly kills: number } | null;
  };
  readonly people: { readonly distinct: number };
  readonly pvp: {
    readonly battles: number;
    readonly wins: number;
    readonly losses: number;
  } | null;
  readonly online: {
    readonly minutes: number;
    readonly minutesByHour: readonly number[];
  } | null;
};

const LEGEND_MAGNET_LEGENDS = 10;

const UNLUCKY_KILLS_WITHOUT_LEGEND = 250;

const PVP_TERROR_BATTLES = 100;

const NIGHT_HUNTER_MINUTES = 100 * 60;

const NIGHT_HUNTER_SHARE = 0.4;

const PARTY_SOUL_PEOPLE = 100;

const WORKHORSE_KILLS = 5000;

const COLLECTOR_LOOTS = 500;

const dayPartOfHour = (hour: number): WrappedDayPart => {
  if (hour >= 22 || hour < 5) return "night";

  if (hour < 11) return "morning";

  return hour < 17 ? "day" : "evening";
};

const wrappedMinutesByDayPart = (minutesByHour: readonly number[]) => {
  const minutes: Record<WrappedDayPart, number> = {
    night: 0,
    morning: 0,
    day: 0,
    evening: 0,
  };

  for (const [hour, value] of minutesByHour.entries()) {
    minutes[dayPartOfHour(hour)] += value;
  }

  return minutes;
};

export const pickWrappedDayPart = (
  minutesByHour: readonly number[],
): WrappedDayPart | null => {
  const minutes = wrappedMinutesByDayPart(minutesByHour);

  const busiest = maxBy(WRAPPED_DAY_PARTS, (part) => minutes[part]);

  return busiest !== undefined && minutes[busiest] > 0 ? busiest : null;
};

const isPvpTerror = (pvp: WrappedArchetypeStats["pvp"]) =>
  pvp !== null &&
  pvp.battles >= PVP_TERROR_BATTLES &&
  pvp.wins * 2 >= pvp.losses * 3;

const isNightHunter = (online: WrappedArchetypeStats["online"]) =>
  online !== null &&
  online.minutes >= NIGHT_HUNTER_MINUTES &&
  wrappedMinutesByDayPart(online.minutesByHour).night >=
    sum(online.minutesByHour) * NIGHT_HUNTER_SHARE;

export const pickWrappedArchetype = (
  stats: WrappedArchetypeStats,
): WrappedArchetype => {
  const candidates: ReadonlyArray<readonly [WrappedArchetype, boolean]> = [
    ["legendMagnet", stats.loots.legends >= LEGEND_MAGNET_LEGENDS],
    [
      "unlucky",
      (stats.kills.unluckiestNpc?.kills ?? 0) >= UNLUCKY_KILLS_WITHOUT_LEGEND,
    ],
    ["pvpTerror", isPvpTerror(stats.pvp)],
    ["nightHunter", isNightHunter(stats.online)],
    ["partySoul", stats.people.distinct >= PARTY_SOUL_PEOPLE],
    ["workhorse", stats.kills.total >= WORKHORSE_KILLS],
    ["collector", stats.loots.total >= COLLECTOR_LOOTS],
  ];

  return candidates.find(([, matches]) => matches)?.[0] ?? "wanderer";
};
