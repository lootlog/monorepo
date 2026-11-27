import type { PublicWrappedResponseDtoOutput } from "@lootlog/client/main";
import {
  pickWrappedArchetype,
  pickWrappedDayPart,
} from "@lootlog/domain/wrapped";
import { compact, orderBy, upperFirst } from "es-toolkit";
import type { TFunction } from "i18next";
import { formatDuration } from "@/utils/date/format-duration";
import {
  formatCompactCount,
  formatCount,
  formatDayMonth,
  formatHour,
  formatIsoWeekday,
  formatMonth,
  formatMonthGenitive,
  formatShortDate,
  formatWeekdayOfDate,
  localDateOfInstant,
  partialYearStartMonth,
} from "./wrapped-format";

export type WrappedStats = Pick<
  PublicWrappedResponseDtoOutput,
  "year" | "character" | "loots" | "kills" | "people" | "pvp" | "online"
>;

export type WrappedRarity = "uniq" | "hero" | "leg";

type WrappedSlideId =
  | "intro"
  | "loots"
  | "bestDay"
  | "unlucky"
  | "kills"
  | "online"
  | "people"
  | "pvp"
  | "finale";

type WrappedRow = {
  label: string;
  value: string;
  rarity?: WrappedRarity;
};

type WrappedBar = { label: string; value: number };

export type WrappedHeadline = {
  text: string;
  count: number | null;
  isTitle: boolean;
};

export type WrappedSlide = {
  id: WrappedSlideId;
  title: string;
  word: string;
  rarity: WrappedRarity;
  kicker: string;
  headline: WrappedHeadline;
  unit: string;
  rows: WrappedRow[];
  bars: WrappedBar[];
  hours: number[];
  roast: string;
};

export type WrappedAudience = {
  isOwner: boolean;
  fallbackName: string | null;
};

const MAX_ROWS = 4;

const MAX_TYPE_BARS = 5;

const MAX_CREW_BARS = 10;

const countHeadline = (count: number): WrappedHeadline => ({
  text: formatCount(count),
  count,
  isTitle: false,
});

const textHeadline = (text: string): WrappedHeadline => ({
  text,
  count: null,
  isTitle: false,
});

const titleHeadline = (text: string): WrappedHeadline => ({
  text,
  count: null,
  isTitle: true,
});

const tier = <Value>(
  amount: number,
  tiers: ReadonlyArray<readonly [number, Value]>,
  fallback: Value,
) => tiers.find(([minimum]) => amount >= minimum)?.[1] ?? fallback;

const kickerSince = (
  t: TFunction,
  slide: "unlucky" | "kills" | "online",
  trackedSince: string | null,
  year: number,
) => {
  const month = partialYearStartMonth(trackedSince, year);

  return month === null
    ? t(`wrapped.slides.${slide}.kicker`)
    : t(`wrapped.slides.${slide}.kickerSince`, {
        month: formatMonthGenitive(month),
      });
};

const introSlide = (
  stats: WrappedStats,
  t: TFunction,
  audience: WrappedAudience,
): WrappedSlide => {
  const name =
    stats.character?.name ??
    audience.fallbackName ??
    t("wrapped.slides.intro.anonymous");

  return {
    id: "intro",
    title: t("wrapped.slides.intro.title"),
    word: String(stats.year),
    rarity: "leg",
    kicker: t("wrapped.slides.intro.kicker"),
    headline: titleHeadline(
      t(
        audience.isOwner
          ? "wrapped.slides.intro.headline"
          : "wrapped.slides.intro.headlinePublic",
        { year: stats.year },
      ),
    ),
    unit: stats.character
      ? t("wrapped.slides.intro.unit", {
          name,
          world: upperFirst(stats.character.world),
        })
      : name,
    rows: [],
    bars: [],
    hours: [],
    roast: t("wrapped.slides.intro.roast"),
  };
};

const lootsSlide = (
  { loots }: WrappedStats,
  t: TFunction,
): WrappedSlide | null => {
  if (loots.total === 0) return null;

  return {
    id: "loots",
    title: t("wrapped.slides.loots.title"),
    word: t("wrapped.slides.loots.word"),
    rarity: "uniq",
    kicker: t("wrapped.slides.loots.kicker"),
    headline: countHeadline(loots.total),
    unit: t("wrapped.slides.loots.unit", { count: loots.total }),
    rows: [
      {
        label: t("wrapped.slides.loots.unique"),
        value: formatCount(loots.unique),
        rarity: "uniq",
      },
      {
        label: t("wrapped.slides.loots.heroic"),
        value: formatCount(loots.heroic),
        rarity: "hero",
      },
      {
        label: t("wrapped.slides.loots.legends"),
        value: formatCount(loots.legends),
        rarity: "leg",
      },
    ],
    bars: [],
    hours: [],
    roast: t(
      tier(
        loots.legends,
        [
          [10, "wrapped.slides.loots.roastMany"],
          [1, "wrapped.slides.loots.roastSome"],
        ],
        "wrapped.slides.loots.roastNone",
      ),
    ),
  };
};

const luckRows = ({ loots }: WrappedStats, t: TFunction): WrappedRow[] =>
  compact([
    loots.doubleHit && {
      label: t(
        loots.doubleHit.seconds === 0
          ? "wrapped.slides.bestDay.doubleHitSameFight"
          : "wrapped.slides.bestDay.doubleHit",
      ),
      value:
        loots.doubleHit.seconds === 0
          ? t("wrapped.slides.bestDay.sameFight")
          : formatDuration(loots.doubleHit.seconds, "human"),
    },
    loots.firstLegend && {
      label: t("wrapped.slides.bestDay.firstLegend", {
        date: formatDayMonth(localDateOfInstant(loots.firstLegend.droppedAt)),
      }),
      value: loots.firstLegend.itemName,
    },
    loots.luckyNpc && {
      label: t("wrapped.slides.bestDay.luckyNpc"),
      value: loots.luckyNpc.name,
    },
    loots.luckyHour && {
      label: t("wrapped.slides.bestDay.luckyHour"),
      value: formatHour(loots.luckyHour.hour),
    },
    loots.luckyWeekday && {
      label: t("wrapped.slides.bestDay.luckyWeekday"),
      value: formatIsoWeekday(loots.luckyWeekday.weekday),
    },
    loots.bestMonth && {
      label: t("wrapped.slides.bestDay.bestMonth"),
      value: formatMonth(loots.bestMonth.month),
    },
    loots.luckyMap && {
      label: t("wrapped.slides.bestDay.luckyMap"),
      value: loots.luckyMap.name,
    },
  ]).slice(0, MAX_ROWS);

const bestDayLoots = (
  day: { legends: number; heroic: number },
  t: TFunction,
) => {
  const legends = t("wrapped.count.legends", { count: day.legends });
  const heroics = t("wrapped.count.heroics", { count: day.heroic });

  if (day.legends > 0 && day.heroic > 0) {
    return t("wrapped.slides.bestDay.both", { legends, heroics });
  }

  return day.legends > 0 ? legends : heroics;
};

const bestDaySlide = (
  stats: WrappedStats,
  t: TFunction,
): WrappedSlide | null => {
  const day = stats.loots.bestDay;

  if (!day || day.legends + day.heroic === 0) return null;

  return {
    id: "bestDay",
    title: t("wrapped.slides.bestDay.title"),
    word: formatDayMonth(day.date),
    rarity: "leg",
    kicker: t("wrapped.slides.bestDay.kicker"),
    headline: textHeadline(formatShortDate(day.date)),
    unit: t("wrapped.slides.bestDay.unit", {
      weekday: formatWeekdayOfDate(day.date),
      loots: bestDayLoots(day, t),
    }),
    rows: luckRows(stats, t),
    bars: [],
    hours: [],
    roast: t(
      tier(
        day.legends,
        [
          [2, "wrapped.slides.bestDay.roastMany"],
          [1, "wrapped.slides.bestDay.roastOne"],
        ],
        "wrapped.slides.bestDay.roastNone",
      ),
    ),
  };
};

const unluckySlide = (
  { kills, loots, year }: WrappedStats,
  t: TFunction,
): WrappedSlide | null => {
  const npc = kills.unluckiestNpc;

  if (!npc || npc.kills === 0) return null;

  return {
    id: "unlucky",
    title: t("wrapped.slides.unlucky.title"),
    word: t("wrapped.slides.unlucky.word"),
    rarity: "hero",
    kicker: kickerSince(t, "unlucky", kills.trackedSince, year),
    headline: countHeadline(npc.kills),
    unit: t("wrapped.slides.unlucky.unit", {
      count: npc.kills,
      npc: npc.name,
    }),
    rows: compact([
      loots.longestDrought && {
        label: t("wrapped.slides.unlucky.drought"),
        value: t("wrapped.count.days", { count: loots.longestDrought.days }),
      },
      loots.legendsToOthers > 0 && {
        label: t("wrapped.slides.unlucky.toOthers"),
        value: formatCount(loots.legendsToOthers),
      },
      loots.topTaker && {
        label: t("wrapped.slides.unlucky.topTaker"),
        value: loots.topTaker.name,
      },
    ]),
    bars: [],
    hours: [],
    roast: t(
      tier(
        npc.kills,
        [
          [300, "wrapped.slides.unlucky.roastHeavy"],
          [100, "wrapped.slides.unlucky.roastMedium"],
        ],
        "wrapped.slides.unlucky.roastLight",
      ),
    ),
  };
};

const killRows = ({ kills }: WrappedStats, t: TFunction): WrappedRow[] =>
  compact([
    kills.recordDay && {
      label: t("wrapped.slides.kills.recordDay", {
        date: formatDayMonth(kills.recordDay.date),
      }),
      value: formatCount(kills.recordDay.kills),
    },
    kills.recordHour && {
      label: t("wrapped.slides.kills.recordHour"),
      value: formatCount(kills.recordHour.kills),
    },
    kills.longestMarathonHours > 0 && {
      label: t("wrapped.slides.kills.marathon"),
      value: t("wrapped.count.hours", { count: kills.longestMarathonHours }),
    },
    kills.longestDayStreak > 1 && {
      label: t("wrapped.slides.kills.dayStreak"),
      value: t("wrapped.count.days", { count: kills.longestDayStreak }),
    },
    kills.distinctNpcs > 0 && {
      label: t("wrapped.slides.kills.distinct"),
      value: formatCount(kills.distinctNpcs),
    },
  ]).slice(0, MAX_ROWS);

const killsSlide = (stats: WrappedStats, t: TFunction): WrappedSlide | null => {
  const { kills } = stats;

  if (kills.total === 0) return null;

  return {
    id: "kills",
    title: t("wrapped.slides.kills.title"),
    word: t("wrapped.slides.kills.word"),
    rarity: "leg",
    kicker: kickerSince(t, "kills", kills.trackedSince, stats.year),
    headline: countHeadline(kills.total),
    unit: t("wrapped.slides.kills.unit", { count: kills.total }),
    rows: killRows(stats, t),
    bars: orderBy(
      kills.byType.filter((entry) => entry.kills > 0),
      [(entry) => entry.kills],
      ["desc"],
    )
      .slice(0, MAX_TYPE_BARS)
      .map((entry) => ({
        label: t(`npcType.${entry.type}`),
        value: entry.kills,
      })),
    hours: [],
    roast: t(
      tier(
        kills.total,
        [
          [20_000, "wrapped.slides.kills.roastHeavy"],
          [3000, "wrapped.slides.kills.roastMedium"],
        ],
        "wrapped.slides.kills.roastLight",
      ),
    ),
  };
};

const onlineUnit = (hours: number, t: TFunction) => {
  const unit = t("wrapped.slides.online.unit", { count: hours });
  const days = Math.floor(hours / 24);

  return days > 0
    ? t("wrapped.slides.online.unitWithDays", {
        unit,
        days: t("wrapped.slides.online.fullDays", { count: days }),
      })
    : unit;
};

const onlineSlide = (
  { online, year }: WrappedStats,
  t: TFunction,
): WrappedSlide | null => {
  const hours = Math.floor((online?.minutes ?? 0) / 60);

  if (!online || hours === 0) return null;

  const dayPart = pickWrappedDayPart(online.minutesByHour);
  const busiest = Math.max(...online.minutesByHour, 1);

  return {
    id: "online",
    title: t("wrapped.slides.online.title"),
    word: t("wrapped.slides.online.word"),
    rarity: "uniq",
    kicker: kickerSince(t, "online", online.trackedSince, year),
    headline: countHeadline(hours),
    unit: onlineUnit(hours, t),
    rows: compact([
      dayPart && {
        label: t("wrapped.slides.online.dayPart"),
        value: t(`wrapped.dayPart.${dayPart}`),
      },
      online.longestSessionMinutes > 0 && {
        label: t("wrapped.slides.online.longestSession"),
        value: formatDuration(online.longestSessionMinutes * 60, "human"),
      },
      online.latestLogout && {
        label: t("wrapped.slides.online.latestLogout"),
        value: online.latestLogout,
      },
    ]),
    bars: [],
    hours: online.minutesByHour.map((minutes) => minutes / busiest),
    roast: t(
      dayPart === "night"
        ? "wrapped.slides.online.roastNight"
        : tier(
            hours,
            [[500, "wrapped.slides.online.roastHeavy"]],
            "wrapped.slides.online.roastLight",
          ),
    ),
  };
};

const peopleSlide = (
  { people }: WrappedStats,
  t: TFunction,
): WrappedSlide | null => {
  if (people.distinct === 0) return null;

  const bars = people.crew
    .filter((teammate) => teammate.loots > 0)
    .slice(0, MAX_CREW_BARS)
    .map((teammate) => ({ label: teammate.name, value: teammate.loots }));

  return {
    id: "people",
    title: t("wrapped.slides.people.title"),
    word: t("wrapped.slides.people.word"),
    rarity: "hero",
    kicker: t(
      bars.length === MAX_CREW_BARS
        ? "wrapped.slides.people.kickerTen"
        : "wrapped.slides.people.kicker",
    ),
    headline: countHeadline(people.distinct),
    unit: t("wrapped.slides.people.unit", { count: people.distinct }),
    rows: compact([
      people.bestDuo && {
        label:
          people.bestDuo.legends > 0
            ? t("wrapped.slides.people.bestDuoLegends", {
                legends: t("wrapped.count.legends", {
                  count: people.bestDuo.legends,
                }),
              })
            : t("wrapped.slides.people.bestDuo"),
        value: people.bestDuo.name,
      },
    ]),
    bars,
    hours: [],
    roast: t(
      tier(
        people.distinct,
        [
          [100, "wrapped.slides.people.roastCrowd"],
          [20, "wrapped.slides.people.roastCrew"],
        ],
        "wrapped.slides.people.roastFew",
      ),
    ),
  };
};

type WrappedPvp = NonNullable<WrappedStats["pvp"]>;

const pvpRows = (pvp: WrappedPvp, t: TFunction): WrappedRow[] =>
  compact([
    pvp.damageDealt > 0 && {
      label: t("wrapped.slides.pvp.damage"),
      value: formatCompactCount(pvp.damageDealt),
    },
    pvp.nemesis && {
      label: t("wrapped.slides.pvp.nemesis", { count: pvp.nemesis.losses }),
      value: pvp.nemesis.name,
    },
    pvp.favouriteVictim && {
      label: t("wrapped.slides.pvp.victim", {
        count: pvp.favouriteVictim.wins,
      }),
      value: pvp.favouriteVictim.name,
    },
    pvp.giantSlain && {
      label: t("wrapped.slides.pvp.giant"),
      value: t("wrapped.count.levels", { count: pvp.giantSlain.levelGap }),
    },
  ]);

const pvpRoast = (pvp: WrappedPvp) => {
  if (pvp.wins >= pvp.losses * 2) return "wrapped.slides.pvp.roastDominant";

  return pvp.wins >= pvp.losses
    ? "wrapped.slides.pvp.roastPositive"
    : "wrapped.slides.pvp.roastNegative";
};

const pvpSlide = ({ pvp }: WrappedStats, t: TFunction): WrappedSlide | null => {
  if (!pvp || pvp.wins + pvp.losses === 0) return null;

  return {
    id: "pvp",
    title: t("wrapped.slides.pvp.title"),
    word: t("wrapped.slides.pvp.word"),
    rarity: "leg",
    kicker: t("wrapped.slides.pvp.kicker"),
    headline: textHeadline(`${pvp.wins}:${pvp.losses}`),
    unit:
      pvp.longestWinStreak > 1
        ? t("wrapped.slides.pvp.unitStreak", { count: pvp.longestWinStreak })
        : t("wrapped.slides.pvp.unit"),
    rows: pvpRows(pvp, t),
    bars: orderBy(
      pvp.legendaryBonuses.filter((entry) => entry.count > 0),
      [(entry) => entry.count],
      ["desc"],
    )
      .slice(0, MAX_TYPE_BARS)
      .map((entry) => ({
        label: t(`wrapped.bonuses.${entry.bonus}`),
        value: entry.count,
      })),
    hours: [],
    roast: t(pvpRoast(pvp)),
  };
};

const finaleSlide = (
  stats: WrappedStats,
  t: TFunction,
  audience: WrappedAudience,
): WrappedSlide => {
  const archetype = pickWrappedArchetype(stats);
  const hours = Math.floor((stats.online?.minutes ?? 0) / 60);

  return {
    id: "finale",
    title: t("wrapped.slides.finale.title"),
    word: t("wrapped.slides.finale.word"),
    rarity: "leg",
    kicker: t(
      audience.isOwner
        ? "wrapped.slides.finale.kicker"
        : "wrapped.slides.finale.kickerPublic",
      { year: stats.year },
    ),
    headline: titleHeadline(t(`wrapped.archetypes.${archetype}.title`)),
    unit: t(`wrapped.archetypes.${archetype}.line`),
    rows: compact([
      stats.loots.total > 0 && {
        label: t("wrapped.slides.finale.loots"),
        value: formatCount(stats.loots.total),
      },
      stats.loots.legends > 0 && {
        label: t("wrapped.slides.finale.legends"),
        value: formatCount(stats.loots.legends),
      },
      stats.kills.total > 0 && {
        label: t("wrapped.slides.finale.kills"),
        value: formatCount(stats.kills.total),
      },
      stats.pvp &&
        stats.pvp.wins + stats.pvp.losses > 0 && {
          label: t("wrapped.slides.finale.pvp"),
          value: `${stats.pvp.wins}:${stats.pvp.losses}`,
        },
      hours > 0 && {
        label: t("wrapped.slides.finale.hours"),
        value: formatCount(hours),
      },
    ]).slice(0, MAX_ROWS),
    bars: [],
    hours: [],
    roast: t(
      audience.isOwner
        ? "wrapped.slides.finale.roast"
        : "wrapped.slides.finale.roastPublic",
    ),
  };
};

export const buildWrappedSlides = (
  stats: WrappedStats,
  t: TFunction,
  audience: WrappedAudience,
): WrappedSlide[] => {
  const chapters = compact([
    lootsSlide(stats, t),
    bestDaySlide(stats, t),
    unluckySlide(stats, t),
    killsSlide(stats, t),
    onlineSlide(stats, t),
    peopleSlide(stats, t),
    pvpSlide(stats, t),
  ]);

  return chapters.length === 0
    ? []
    : [
        introSlide(stats, t, audience),
        ...chapters,
        finaleSlide(stats, t, audience),
      ];
};

export const headlineLength = (headline: WrappedHeadline) => {
  if (headline.isTitle) return "t";

  if (headline.text.length <= 3) return "s";

  if (headline.text.length <= 5) return "m";

  return headline.text.length <= 7 ? "l" : "x";
};

export const slideDensity = (slide: WrappedSlide) => {
  if (slide.id === "finale") return " dense fin";

  const isDense =
    slide.bars.length > 6 ||
    (slide.bars.length > 0 && slide.rows.length > 2) ||
    slide.hours.length > 0;

  return isDense ? " dense" : "";
};
