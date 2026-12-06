import type { WrappedStyle } from "@lootlog/schema/wrapped";
import { maxBy, sum, sumBy } from "es-toolkit";

const WRAPPED_DAY_PARTS = ["night", "morning", "day", "evening"] as const;

export type WrappedDayPart = (typeof WRAPPED_DAY_PARTS)[number];

export type WrappedTitleFamily =
  | "luck"
  | "badLuck"
  | "grind"
  | "people"
  | "pvp"
  | "online"
  | "loot"
  | "free";

type Counted<Key extends string> = { readonly [K in Key]: number };

export type WrappedTitleStats = {
  readonly loots: Counted<
    "total" | "heroic" | "legends" | "legendsCaught" | "legendsToOthers"
  > & {
    readonly bestDay: Counted<"legends"> | null;
    readonly luckyWeekday: Counted<"legends"> | null;
    readonly luckyHour: Counted<"hour" | "legends"> | null;
    readonly longestDrought: Counted<"days"> | null;
    readonly luckyNpc: Counted<"legends"> | null;
    readonly topTaker: Counted<"legends"> | null;
  };
  readonly kills: Counted<
    "total" | "distinctNpcs" | "longestMarathonHours" | "longestDayStreak"
  > & {
    readonly byType: ReadonlyArray<
      { readonly type: string } & Counted<"kills">
    >;
    readonly months: ReadonlyArray<Counted<"month" | "kills">>;
    readonly recordHour: Counted<"kills"> | null;
    readonly unluckiestNpc: Counted<"kills"> | null;
    readonly characters: ReadonlyArray<
      { readonly world: string } & Counted<"kills">
    >;
  };
  readonly people: Counted<"distinct"> & {
    readonly crew: ReadonlyArray<Counted<"loots">>;
  };
  readonly pvp:
    | (Counted<
        | "battles"
        | "wins"
        | "losses"
        | "longestWinStreak"
        | "damageDealt"
        | "evasions"
        | "blocks"
      > & {
        readonly nemesis: Counted<"losses"> | null;
        readonly favouriteVictim: Counted<"wins"> | null;
        readonly giantSlain: Counted<"levelGap"> | null;
        readonly legendaryBonuses: ReadonlyArray<
          { readonly bonus: string } & Counted<"count">
        >;
      })
    | null;
  readonly online:
    | (Counted<
        "minutes" | "activeDays" | "longestDayStreak" | "longestSessionMinutes"
      > & {
        readonly minutesByHour: readonly number[];
        readonly minutesByWeekday: readonly number[];
      })
    | null;
};

type Pvp = NonNullable<WrappedTitleStats["pvp"]>;

type Online = NonNullable<WrappedTitleStats["online"]>;

export const WRAPPED_NIGHT = { startsAt: 22, endsAt: 5 } as const;

const dayPartOfHour = (hour: number): WrappedDayPart => {
  if (hour >= WRAPPED_NIGHT.startsAt || hour < WRAPPED_NIGHT.endsAt)
    return "night";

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

const share = (part: number, whole: number) => (whole > 0 ? part / whole : 0);

const killsOfType = ({ kills }: WrappedTitleStats, type: string) =>
  kills.byType.find((entry) => entry.type === type)?.kills ?? 0;

const activeCharacters = ({ kills }: WrappedTitleStats) =>
  kills.characters.filter((character) => character.kills > 0);

const busiestKillMonth = ({ kills }: WrappedTitleStats) =>
  maxBy(kills.months, (month) => month.kills);

const WEEKEND = [4, 5, 6];

const SETTLED_ONLINE_MINUTES = 50 * 60;

const SETTLED_ONLINE_DAYS = 30;

const dailyMinutes = (online: Online) =>
  online.activeDays >= SETTLED_ONLINE_DAYS
    ? online.minutes / online.activeDays
    : 0;

const onlineShare = (
  online: Online | null,
  minutes: (online: Online) => number,
) =>
  online !== null && online.minutes >= SETTLED_ONLINE_MINUTES
    ? share(minutes(online), sum(online.minutesByHour))
    : 0;

const nightShare = (online: Online | null) =>
  onlineShare(
    online,
    (settled) => wrappedMinutesByDayPart(settled.minutesByHour).night,
  );

const dawnShare = (online: Online | null) =>
  onlineShare(online, (settled) => sum(settled.minutesByHour.slice(5, 9)));

const weekendShare = (online: Online | null) =>
  online !== null && online.minutes >= SETTLED_ONLINE_MINUTES
    ? share(
        sumBy(WEEKEND, (weekday) => online.minutesByWeekday[weekday] ?? 0),
        sum(online.minutesByWeekday),
      )
    : 0;

const bonusCount = (pvp: Pvp | null, bonus: string) =>
  pvp?.legendaryBonuses.find((entry) => entry.bonus === bonus)?.count ?? 0;

const decided = (pvp: Pvp) => pvp.wins + pvp.losses;

type TitleRule = readonly [
  family: WrappedTitleFamily,
  earned: (stats: WrappedTitleStats) => boolean,
];

const WRAPPED_TITLE_RULES = {
  uniqueCollector: [
    "loot",
    ({ loots }) => loots.legends === 0 && loots.total >= 100,
  ],
  loneWolf: [
    "people",
    ({ loots, people }) => loots.total >= 50 && people.distinct <= 10,
  ],
  almostLegend: [
    "badLuck",
    ({ loots }) => loots.heroic >= 300 && loots.legends <= 3,
  ],
  privateSponsor: [
    "badLuck",
    ({ loots }) =>
      (loots.topTaker?.legends ?? 0) >= 8 &&
      share(loots.topTaker?.legends ?? 0, loots.legendsToOthers) >= 0.2,
  ],
  afterMidnight: [
    "luck",
    ({ loots }) =>
      loots.legends >= 10 &&
      (loots.luckyHour?.legends ?? 0) >= 3 &&
      (loots.luckyHour?.hour ?? 12) < 5,
  ],
  closedCircle: [
    "people",
    ({ loots, people }) => loots.total >= 300 && people.distinct <= 40,
  ],
  sponsor: [
    "badLuck",
    ({ loots }) =>
      loots.legends >= 30 && share(loots.legendsToOthers, loots.legends) >= 0.7,
  ],
  balanced: [
    "pvp",
    ({ pvp }) =>
      !!pvp &&
      decided(pvp) >= 300 &&
      Math.abs(pvp.wins - pvp.losses) <= decided(pvp) * 0.01,
  ],
  legendVault: ["luck", ({ loots }) => loots.legendsCaught >= 150],
  oneSitting: [
    "online",
    ({ online }) => (online?.longestSessionMinutes ?? 0) >= 18 * 60,
  ],
  resident: ["online", ({ online }) => !!online && dailyMinutes(online) >= 600],
  stickyFingers: [
    "luck",
    ({ loots }) =>
      loots.legends >= 20 && share(loots.legendsCaught, loots.legends) >= 0.45,
  ],
  inseparable: [
    "people",
    ({ loots, people }) =>
      loots.total >= 200 &&
      people.distinct >= 2 &&
      share(people.crew[0]?.loots ?? 0, loots.total) >= 0.6,
  ],
  globetrotter: [
    "grind",
    (stats) =>
      new Set(activeCharacters(stats).map((character) => character.world))
        .size >= 5,
  ],
  witness: [
    "badLuck",
    ({ loots }) =>
      loots.legends >= 5 &&
      loots.legendsCaught === 0 &&
      share(loots.legendsToOthers, loots.legends) >= 0.8,
  ],
  earlyBird: ["online", ({ online }) => dawnShare(online) >= 0.3],
  punchingBag: [
    "pvp",
    ({ pvp }) => !!pvp && pvp.battles >= 100 && pvp.losses >= pvp.wins * 1.5,
  ],
  pvpTerror: [
    "pvp",
    ({ pvp }) => !!pvp && pvp.battles >= 300 && pvp.wins >= pvp.losses * 3,
  ],
  untouchable: [
    "pvp",
    ({ pvp }) =>
      !!pvp && pvp.battles >= 300 && pvp.evasions >= pvp.battles * 3.2,
  ],
  regular: [
    "luck",
    ({ loots }) =>
      loots.legends >= 15 &&
      share(loots.luckyNpc?.legends ?? 0, loots.legends) >= 0.5,
  ],
  unstoppable: ["pvp", ({ pvp }) => (pvp?.longestWinStreak ?? 0) >= 60],
  shieldWall: [
    "pvp",
    ({ pvp }) => !!pvp && pvp.battles >= 300 && pvp.blocks >= pvp.battles * 5,
  ],
  nineLives: ["pvp", ({ pvp }) => bonusCount(pvp, "lastheal") >= 1500],
  oneLegend: ["luck", ({ loots }) => loots.legends === 1],
  collector: ["loot", ({ loots }) => loots.total >= 10_000],
  heroicWardrobe: ["loot", ({ loots }) => loots.heroic >= 15_000],
  legendMagnet: ["luck", ({ loots }) => loots.legendsCaught >= 80],
  dayOfGlory: ["luck", ({ loots }) => (loots.bestDay?.legends ?? 0) >= 10],
  weekendShift: ["online", ({ online }) => weekendShare(online) >= 0.6],
  nightmare: ["pvp", ({ pvp }) => (pvp?.favouriteVictim?.wins ?? 0) >= 80],
  favouriteTarget: ["pvp", ({ pvp }) => (pvp?.nemesis?.losses ?? 0) >= 70],
  calendarChosen: [
    "luck",
    ({ loots }) =>
      loots.legends >= 15 &&
      share(loots.luckyWeekday?.legends ?? 0, loots.legends) >= 0.35,
  ],
  drought: ["badLuck", ({ loots }) => (loots.longestDrought?.days ?? 0) >= 120],
  artillery: ["pvp", ({ pvp }) => (pvp?.damageDealt ?? 0) >= 500_000_000],
  mower: ["grind", ({ kills }) => (kills.recordHour?.kills ?? 0) >= 120],
  giantSlayer: ["pvp", ({ pvp }) => (pvp?.giantSlain?.levelGap ?? 0) >= 190],
  nightShift: ["online", ({ online }) => nightShare(online) >= 0.4],
  brawler: ["pvp", ({ pvp }) => (pvp?.battles ?? 0) >= 3500],
  attendance: ["online", ({ online }) => (online?.longestDayStreak ?? 0) >= 75],
  oneManArmy: ["grind", (stats) => activeCharacters(stats).length >= 22],
  marathon: ["grind", ({ kills }) => kills.longestMarathonHours >= 20],
  thirdDegree: ["grind", (stats) => killsOfType(stats, "ELITE3") >= 250],
  bestiary: ["grind", ({ kills }) => kills.distinctNpcs >= 140],
  volunteer: [
    "badLuck",
    ({ loots, kills }) =>
      loots.total > 0 && loots.legends === 0 && kills.total >= 500,
  ],
  strawFire: [
    "free",
    (stats) => {
      const busiest = busiestKillMonth(stats);

      return (
        busiest !== undefined &&
        stats.kills.total >= 200 &&
        busiest.month <= 10 &&
        share(busiest.kills, stats.kills.total) >= 0.75
      );
    },
  ],
  harvester: ["grind", ({ kills }) => kills.total >= 14_000],
  titanTerror: ["grind", (stats) => killsOfType(stats, "TITAN") >= 200],
  secondJob: [
    "online",
    ({ online }) => !!online && dailyMinutes(online) >= 360,
  ],
  seasonalHunter: ["grind", (stats) => killsOfType(stats, "EVENT_HERO") >= 200],
  noDayOff: ["grind", ({ kills }) => kills.longestDayStreak >= 80],
  everybodyKnows: ["people", ({ people }) => people.distinct >= 1300],
  noWitnesses: [
    "free",
    ({ loots, kills }) => loots.total === 0 && kills.total >= 100,
  ],
  sisyphus: [
    "badLuck",
    ({ kills }) => (kills.unluckiestNpc?.kills ?? 0) >= 900,
  ],
  colossusBane: ["grind", (stats) => killsOfType(stats, "COLOSSUS") >= 1100],
  heroShadow: ["grind", (stats) => killsOfType(stats, "HERO") >= 380],
  passingThrough: [
    "free",
    ({ loots, kills }) => loots.total < 30 && kills.total < 100,
  ],
  onHolidays: [
    "free",
    ({ loots, kills }) => loots.total < 150 && kills.total < 300,
  ],
  slowLearner: [
    "pvp",
    ({ pvp }) => !!pvp && pvp.battles >= 50 && pvp.losses > pvp.wins,
  ],
  longFast: ["badLuck", ({ loots }) => (loots.longestDrought?.days ?? 0) >= 50],
  troubleSeeker: ["pvp", ({ pvp }) => (pvp?.battles ?? 0) >= 1000],
  fullWardrobe: ["grind", (stats) => activeCharacters(stats).length >= 10],
  unlucky: ["badLuck", ({ kills }) => (kills.unluckiestNpc?.kills ?? 0) >= 400],
  workhorse: ["grind", ({ kills }) => kills.total >= 4500],
  partySoul: ["people", ({ people }) => people.distinct >= 600],
  curiousOfWorld: ["grind", ({ kills }) => kills.distinctNpcs >= 75],
  likeClockwork: ["grind", ({ kills }) => kills.longestDayStreak >= 30],
  oneMoreRound: ["grind", ({ kills }) => kills.longestMarathonHours >= 13],
  everyParty: ["people", ({ people }) => people.distinct >= 300],
  wanderer: ["free", () => true],
} as const satisfies Record<string, TitleRule>;

export type WrappedTitle = keyof typeof WRAPPED_TITLE_RULES;

export const WRAPPED_TITLES = Object.keys(WRAPPED_TITLE_RULES).filter(
  (title): title is WrappedTitle => title in WRAPPED_TITLE_RULES,
);

const wrappedTitleFamily = (title: WrappedTitle): WrappedTitleFamily =>
  WRAPPED_TITLE_RULES[title][0];

const FAMILY_STYLE: Record<WrappedTitleFamily, WrappedStyle> = {
  luck: "forge",
  badLuck: "casino",
  pvp: "poster",
  online: "stars",
  people: "glass",
  grind: "item",
  loot: "card",
  free: "circle",
};

export const wrappedTitleDefaultStyle = (title: WrappedTitle): WrappedStyle =>
  FAMILY_STYLE[wrappedTitleFamily(title)];

export const pickWrappedTitle = (stats: WrappedTitleStats): WrappedTitle =>
  WRAPPED_TITLES.find((title) => WRAPPED_TITLE_RULES[title][1](stats)) ??
  "wanderer";
