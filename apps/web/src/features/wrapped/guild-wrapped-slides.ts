import { formatWrappedCount } from "@lootlog/schema/wrapped-headline";
import type { GuildWrappedResponseDtoOutput } from "@lootlog/client/main";
import { compact } from "es-toolkit";
import type { TFunction } from "i18next";
import { formatDayMonth, formatShortDate } from "./wrapped-format";
import {
  bestDayUnit,
  countHeadline,
  kickerSince,
  luckRows,
  rarityRows,
  recordDayRow,
  textHeadline,
  tier,
  titleHeadline,
  topBars,
  type WrappedRow,
  type WrappedSlide,
} from "./wrapped-slide";

export type GuildWrappedStats = Pick<
  GuildWrappedResponseDtoOutput,
  "year" | "loots" | "kills" | "awards" | "standing"
>;

const TOP_STANDING_PERCENTILE = 10;

const UPPER_HALF_PERCENTILE = 50;

const FULL_GALA_AWARDS = 4;

const standingText = (
  standing: NonNullable<GuildWrappedStats["standing"]>,
  t: TFunction,
) =>
  t("wrapped.guild.slides.standing.headline", {
    percentile: standing.percentile,
  });

const introSlide = (
  stats: GuildWrappedStats,
  name: string,
  t: TFunction,
): WrappedSlide => ({
  id: "intro",
  title: t("wrapped.slides.intro.title"),
  word: String(stats.year),
  rarity: "leg",
  kicker: t("wrapped.guild.slides.intro.kicker"),
  headline: titleHeadline(
    t("wrapped.guild.slides.intro.headline", { year: stats.year }),
  ),
  unit: name,
  rows: [],
  bars: [],
  hours: [],
  roast: t("wrapped.slides.intro.roast"),
});

const lootsSlide = (
  { loots }: GuildWrappedStats,
  t: TFunction,
): WrappedSlide | null => {
  if (loots.total === 0) return null;

  return {
    id: "loots",
    title: t("wrapped.slides.loots.title"),
    word: t("wrapped.slides.loots.word"),
    rarity: "uniq",
    kicker: t("wrapped.guild.slides.loots.kicker"),
    headline: countHeadline(loots.total),
    unit: t("wrapped.slides.loots.unit", { count: loots.total }),
    rows: rarityRows(loots, t),
    bars: [],
    hours: [],
    roast: t(
      tier(
        loots.legends,
        [
          [100, "wrapped.guild.slides.loots.roastMany"],
          [1, "wrapped.guild.slides.loots.roastSome"],
        ],
        "wrapped.guild.slides.loots.roastNone",
      ),
    ),
  };
};

const bestDaySlide = (
  { loots }: GuildWrappedStats,
  t: TFunction,
): WrappedSlide | null => {
  const day = loots.bestDay;

  if (!day || day.legends + day.heroic === 0) return null;

  return {
    id: "bestDay",
    title: t("wrapped.slides.bestDay.title"),
    word: formatDayMonth(day.date),
    rarity: "leg",
    kicker: t("wrapped.guild.slides.bestDay.kicker"),
    headline: textHeadline(formatShortDate(day.date)),
    unit: bestDayUnit(day, t),
    rows: luckRows(loots, t),
    bars: [],
    hours: [],
    roast: t(
      tier(
        day.legends,
        [
          [5, "wrapped.guild.slides.bestDay.roastMany"],
          [1, "wrapped.guild.slides.bestDay.roastSome"],
        ],
        "wrapped.slides.bestDay.roastNone",
      ),
    ),
  };
};

const killsSlide = (
  { kills, year }: GuildWrappedStats,
  t: TFunction,
): WrappedSlide | null => {
  if (kills.total === 0) return null;

  return {
    id: "kills",
    title: t("wrapped.slides.kills.title"),
    word: t("wrapped.slides.kills.word"),
    rarity: "leg",
    kicker: kickerSince(
      t,
      "wrapped.guild.slides.kills",
      kills.trackedSince,
      year,
    ),
    headline: countHeadline(kills.total),
    unit: t("wrapped.slides.kills.unit", { count: kills.total }),
    rows: compact([kills.recordDay && recordDayRow(kills.recordDay, t)]),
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
          [300_000, "wrapped.guild.slides.kills.roastHeavy"],
          [50_000, "wrapped.guild.slides.kills.roastMedium"],
        ],
        "wrapped.slides.kills.roastLight",
      ),
    ),
  };
};

const awardRows = ({ awards }: GuildWrappedStats, t: TFunction): WrappedRow[] =>
  compact([
    awards.luckiest && {
      label: t("wrapped.guild.slides.awards.luckiest"),
      value: awards.luckiest.name,
    },
    awards.unluckiest && {
      label: t("wrapped.guild.slides.awards.unluckiest"),
      value: awards.unluckiest.name,
    },
    awards.hardestWorker && {
      label: t("wrapped.guild.slides.awards.hardestWorker"),
      value: awards.hardestWorker.name,
    },
    awards.nightOwl && {
      label: t("wrapped.guild.slides.awards.nightOwl"),
      value: awards.nightOwl.name,
    },
    awards.socialite && {
      label: t("wrapped.guild.slides.awards.socialite"),
      value: awards.socialite.name,
    },
    ...(awards.bestDuo?.names ?? []).map((name, index) => ({
      label: t(
        index === 0
          ? "wrapped.guild.slides.awards.bestDuo"
          : "wrapped.guild.slides.awards.duoPartner",
      ),
      value: name,
    })),
  ]);

const awardsSlide = (
  stats: GuildWrappedStats,
  t: TFunction,
): WrappedSlide | null => {
  const rows = awardRows(stats, t);

  if (rows.length === 0) return null;

  return {
    id: "awards",
    title: t("wrapped.guild.slides.awards.title"),
    word: t("wrapped.guild.slides.awards.word"),
    rarity: "hero",
    kicker: t("wrapped.guild.slides.awards.kicker"),
    headline: titleHeadline(t("wrapped.guild.slides.awards.title")),
    unit: t("wrapped.guild.slides.awards.unit", { year: stats.year }),
    rows,
    bars: [],
    hours: [],
    roast: t(
      rows.length >= FULL_GALA_AWARDS
        ? "wrapped.guild.slides.awards.roastFull"
        : "wrapped.guild.slides.awards.roastFew",
    ),
  };
};

const standingRoast = (percentile: number) => {
  if (percentile <= TOP_STANDING_PERCENTILE) {
    return "wrapped.guild.slides.standing.roastTop";
  }

  return percentile <= UPPER_HALF_PERCENTILE
    ? "wrapped.guild.slides.standing.roastUpper"
    : "wrapped.guild.slides.standing.roastLower";
};

const standingSlide = (
  { standing }: GuildWrappedStats,
  t: TFunction,
): WrappedSlide | null => {
  if (!standing) return null;

  return {
    id: "standing",
    title: t("wrapped.guild.slides.standing.title"),
    word: t("wrapped.guild.slides.standing.word"),
    rarity: "uniq",
    kicker: t("wrapped.guild.slides.standing.kicker"),
    headline: textHeadline(standingText(standing, t)),
    unit: t("wrapped.guild.slides.standing.unit", {
      count: standing.organizations,
    }),
    rows: [],
    bars: [],
    hours: [],
    roast: t(standingRoast(standing.percentile)),
  };
};

const finaleSlide = (
  stats: GuildWrappedStats,
  name: string,
  t: TFunction,
): WrappedSlide => ({
  id: "finale",
  title: t("wrapped.guild.slides.finale.title"),
  word: t("wrapped.guild.slides.finale.word"),
  rarity: "leg",
  kicker: t("wrapped.guild.slides.finale.kicker", { year: stats.year }),
  headline: titleHeadline(name),
  unit: t("wrapped.guild.slides.finale.unit"),
  rows: compact([
    stats.loots.total > 0 && {
      label: t("wrapped.slides.finale.loots"),
      value: formatWrappedCount(stats.loots.total),
    },
    stats.loots.legends > 0 && {
      label: t("wrapped.slides.finale.legends"),
      value: formatWrappedCount(stats.loots.legends),
    },
    stats.kills.total > 0 && {
      label: t("wrapped.slides.finale.kills"),
      value: formatWrappedCount(stats.kills.total),
    },
    stats.standing && {
      label: t("wrapped.guild.slides.standing.title"),
      value: standingText(stats.standing, t),
    },
  ]),
  bars: [],
  hours: [],
  roast: t("wrapped.guild.slides.finale.roast"),
});

export const buildGuildWrappedSlides = (
  stats: GuildWrappedStats,
  name: string,
  t: TFunction,
): WrappedSlide[] => {
  const chapters = compact([
    lootsSlide(stats, t),
    bestDaySlide(stats, t),
    killsSlide(stats, t),
    awardsSlide(stats, t),
    standingSlide(stats, t),
  ]);

  return chapters.length === 0
    ? []
    : [introSlide(stats, name, t), ...chapters, finaleSlide(stats, name, t)];
};
