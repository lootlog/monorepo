import type { PublicWrappedResponseDtoOutput } from "@lootlog/client/main";
import {
  pickWrappedArchetype,
  pickWrappedDayPart,
} from "@lootlog/domain/wrapped";
import { compact, upperFirst } from "es-toolkit";
import type { TFunction } from "i18next";
import { formatDuration } from "@/utils/date/format-duration";
import {
  formatCompactCount,
  formatCount,
  formatDayMonth,
  formatShortDate,
} from "./wrapped-format";
import {
  bestDayUnit,
  countHeadline,
  kickerSince,
  luckRows,
  MAX_ROWS,
  rarityRows,
  recordDayRow,
  textHeadline,
  tier,
  titleHeadline,
  topBars,
  type WrappedRow,
  type WrappedSlide,
} from "./wrapped-slide";

export type WrappedStats = Pick<
  PublicWrappedResponseDtoOutput,
  "year" | "character" | "loots" | "kills" | "people" | "pvp" | "online"
>;

export type WrappedAudience = {
  isOwner: boolean;
  fallbackName: string | null;
};

const MAX_CREW_BARS = 10;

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
    rows: rarityRows(loots, t),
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
    unit: bestDayUnit(day, t),
    rows: luckRows(stats.loots, t),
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
    kicker: kickerSince(t, "wrapped.slides.unlucky", kills.trackedSince, year),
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
    kills.recordDay && recordDayRow(kills.recordDay, t),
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
    kicker: kickerSince(
      t,
      "wrapped.slides.kills",
      kills.trackedSince,
      stats.year,
    ),
    headline: countHeadline(kills.total),
    unit: t("wrapped.slides.kills.unit", { count: kills.total }),
    rows: killRows(stats, t),
    bars: topBars(
      kills.byType.map((entry) => ({
        label: t(`npcType.${entry.type}`),
        value: entry.kills,
      })),
    ),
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
    kicker: kickerSince(t, "wrapped.slides.online", online.trackedSince, year),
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
    bars: topBars(
      pvp.legendaryBonuses.map((entry) => ({
        label: t(`wrapped.bonuses.${entry.bonus}`),
        value: entry.count,
      })),
    ),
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
