import { formatWrappedCount } from "@lootlog/schema/wrapped-headline";
import type { GuildWrappedResponseDtoOutput } from "@lootlog/client/main";
import { compact } from "es-toolkit";
import type { TFunction } from "i18next";
import { formatDayMonth } from "./wrapped-format";
import { legendCountdown } from "./wrapped-legends";
import {
  bestDayUnit,
  countHeadline,
  leadSince,
  luckRows,
  rarityFigure,
  recordDayRow,
  textHeadline,
  tier,
  topBars,
  type StatementScreen,
  type WrappedScreen,
} from "./wrapped-screen";

export type GuildWrappedStats = Pick<
  GuildWrappedResponseDtoOutput,
  "year" | "loots" | "kills" | "awards" | "standing"
>;

type Chapter = (
  stats: GuildWrappedStats,
  t: TFunction,
) => Array<WrappedScreen | false | null | undefined>;

const TOP_STANDING_PERCENTILE = 10;

const UPPER_HALF_PERCENTILE = 50;

const FULL_GALA_AWARDS = 4;

const standingText = (
  standing: NonNullable<GuildWrappedStats["standing"]>,
  t: TFunction,
) =>
  t("wrapped.guild.story.standing.headline", {
    percentile: standing.percentile,
  });

const lootsChapter: Chapter = ({ loots }, t) => {
  if (loots.total === 0) return [];

  const day = loots.bestDay;
  const luck = luckRows(loots, t, "wrapped.story.luck.firstLegend");

  return [
    {
      kind: "number",
      id: "loots",
      chapter: "loots",
      label: t("wrapped.story.loots.label"),
      tone: "gold",
      lead: t("wrapped.guild.story.loots.lead"),
      headline: countHeadline(loots.total),
      unit: t("wrapped.story.loots.unit", { count: loots.total }),
      figure: rarityFigure(loots, t),
      roast: t(
        tier(
          loots.legends,
          [
            [100, "wrapped.guild.story.loots.roastMany"],
            [1, "wrapped.guild.story.loots.roastSome"],
          ],
          "wrapped.guild.story.loots.roastNone",
        ),
      ),
    },
    day &&
      day.legends + day.heroic > 0 && {
        kind: "number",
        id: "bestDay",
        chapter: "loots",
        label: t("wrapped.story.bestDay.label"),
        tone: "gold",
        lead: t("wrapped.guild.story.bestDay.lead"),
        headline: textHeadline(formatDayMonth(day.date)),
        unit: bestDayUnit(day, t),
        roast: t(
          tier(
            day.legends,
            [
              [5, "wrapped.guild.story.bestDay.roastMany"],
              [1, "wrapped.guild.story.bestDay.roastSome"],
            ],
            "wrapped.story.bestDay.roastNone",
          ),
        ),
      },
    luck.length > 1 && {
      kind: "list",
      id: "luck",
      chapter: "loots",
      label: t("wrapped.guild.story.luck.title"),
      tone: "gold",
      title: t("wrapped.guild.story.luck.title"),
      isRanked: false,
      rows: luck,
    },
  ];
};

const legendsChapter: Chapter = ({ loots }, t) => {
  if (loots.legends === 0) return [];

  return [
    {
      kind: "number",
      id: "legends",
      chapter: "legends",
      label: t("wrapped.story.legends.label"),
      tone: "ember",
      lead: t("wrapped.guild.story.legends.lead"),
      headline: countHeadline(loots.legends),
      unit: t("wrapped.story.legends.unit", { count: loots.legends }),
    },
    ...legendCountdown(loots.rarestLegends, t, {
      teaser: t("wrapped.story.legendTeaser.text"),
      teaserSub: (first) =>
        t("wrapped.guild.story.legendTeaser.sub", { first }),
      bestSuffix: t("wrapped.guild.story.legend.bestSuffix"),
      listTitle: t("wrapped.guild.story.legendList.title"),
    }),
  ];
};

const killsChapter: Chapter = ({ kills, year }, t) => {
  if (kills.total === 0) return [];

  return [
    {
      kind: "number",
      id: "kills",
      chapter: "kills",
      label: t("wrapped.story.kills.label"),
      tone: "blood",
      lead: leadSince(t, "wrapped.guild.story.kills", kills.trackedSince, year),
      headline: countHeadline(kills.total),
      unit: t("wrapped.story.kills.unit", { count: kills.total }),
      sub: kills.recordDay
        ? t("wrapped.guild.story.kills.recordDay", {
            date: recordDayRow(kills.recordDay, t).label,
            kills: recordDayRow(kills.recordDay, t).value,
          })
        : undefined,
      figure: {
        kind: "bars",
        bars: topBars(
          kills.byType.map((entry) => ({
            label: t(`npcType.${entry.type}`),
            value: entry.kills,
          })),
        ),
      },
      roast: t(
        tier(
          kills.total,
          [
            [300_000, "wrapped.guild.story.kills.roastHeavy"],
            [50_000, "wrapped.guild.story.kills.roastMedium"],
          ],
          "wrapped.story.kills.roastLight",
        ),
      ),
    },
  ];
};

type Award = { id: string; lead: string; text: string; sub: string };

const awardsOf = ({ awards }: GuildWrappedStats, t: TFunction): Award[] =>
  compact([
    awards.luckiest && {
      id: "luckiest",
      lead: t("wrapped.guild.story.awards.luckiest"),
      text: awards.luckiest.name,
      sub: t("wrapped.guild.story.awards.luckiestSub", {
        legends: formatWrappedCount(awards.luckiest.legends),
      }),
    },
    awards.unluckiest && {
      id: "unluckiest",
      lead: t("wrapped.guild.story.awards.unluckiest"),
      text: awards.unluckiest.name,
      sub: t("wrapped.guild.story.awards.unluckiestSub", {
        caught: formatWrappedCount(awards.unluckiest.caught),
        missed: formatWrappedCount(awards.unluckiest.missed),
      }),
    },
    awards.hardestWorker && {
      id: "hardestWorker",
      lead: t("wrapped.guild.story.awards.hardestWorker"),
      text: awards.hardestWorker.name,
      sub: t("wrapped.guild.story.awards.killsSub", {
        kills: formatWrappedCount(awards.hardestWorker.kills),
      }),
    },
    awards.nightOwl && {
      id: "nightOwl",
      lead: t("wrapped.guild.story.awards.nightOwl"),
      text: awards.nightOwl.name,
      sub: t("wrapped.guild.story.awards.nightKillsSub", {
        kills: formatWrappedCount(awards.nightOwl.kills),
      }),
    },
    awards.socialite && {
      id: "socialite",
      lead: t("wrapped.guild.story.awards.socialite"),
      text: awards.socialite.name,
      sub: t("wrapped.guild.story.awards.socialiteSub", {
        teammates: formatWrappedCount(awards.socialite.teammates),
      }),
    },
    awards.bestDuo &&
      awards.bestDuo.names.length > 0 && {
        id: "bestDuo",
        lead: t("wrapped.guild.story.awards.bestDuo"),
        text: awards.bestDuo.names.join(t("wrapped.guild.story.awards.and")),
        sub: t("wrapped.guild.story.awards.bestDuoSub", {
          legends: formatWrappedCount(awards.bestDuo.legends),
        }),
      },
  ]);

const awardsChapter: Chapter = (stats, t) => {
  const awards = awardsOf(stats, t);

  if (awards.length === 0) return [];

  const roast = t(
    awards.length >= FULL_GALA_AWARDS
      ? "wrapped.guild.story.awards.roastFull"
      : "wrapped.guild.story.awards.roastFew",
  );

  return [
    {
      kind: "statement",
      id: "awardsTeaser",
      chapter: "awards",
      label: t("wrapped.guild.story.awards.title"),
      tone: "frost",
      lead: t("wrapped.guild.story.awards.title"),
      text: t("wrapped.guild.story.awards.teaser"),
      sub: t("wrapped.guild.story.awards.teaserSub", { year: stats.year }),
    },
    ...awards.map((award, index): StatementScreen => ({
      kind: "statement",
      id: `award-${award.id}`,
      chapter: "awards",
      label: award.lead,
      tone: "frost",
      lead: award.lead,
      text: award.text,
      sub: award.sub,
      roast: index === awards.length - 1 ? roast : undefined,
    })),
  ];
};

const standingRoast = (percentile: number) => {
  if (percentile <= TOP_STANDING_PERCENTILE) {
    return "wrapped.guild.story.standing.roastTop";
  }

  return percentile <= UPPER_HALF_PERCENTILE
    ? "wrapped.guild.story.standing.roastUpper"
    : "wrapped.guild.story.standing.roastLower";
};

const standingChapter: Chapter = ({ standing }, t) =>
  standing
    ? [
        {
          kind: "number",
          id: "standing",
          chapter: "standing",
          label: t("wrapped.guild.story.standing.label"),
          tone: "night",
          lead: t("wrapped.guild.story.standing.lead"),
          headline: textHeadline(standingText(standing, t)),
          unit: t("wrapped.guild.story.standing.unit", {
            count: standing.organizations,
          }),
          figure: { kind: "crowd" },
          roast: t(standingRoast(standing.percentile)),
        },
      ]
    : [];

const CHAPTERS: readonly Chapter[] = [
  lootsChapter,
  legendsChapter,
  killsChapter,
  awardsChapter,
  standingChapter,
];

export const buildGuildWrappedScreens = (
  stats: GuildWrappedStats,
  name: string,
  t: TFunction,
): WrappedScreen[] => {
  const chapters = CHAPTERS.flatMap((chapter) => compact(chapter(stats, t)));

  if (chapters.length === 0) return [];

  return [
    {
      kind: "statement",
      id: "intro",
      chapter: "intro",
      label: t("wrapped.guild.story.intro.lead", { year: stats.year }),
      tone: "ember",
      lead: t("wrapped.guild.story.intro.lead", { year: stats.year }),
      text: t("wrapped.guild.story.intro.text", { name }),
      sub: t("wrapped.story.intro.sub"),
    },
    ...chapters,
    {
      kind: "title",
      id: "title",
      chapter: "finale",
      label: t("wrapped.guild.story.finale.label"),
      tone: "gold",
      lead: t("wrapped.guild.story.finale.lead", { year: stats.year }),
      title: name,
      line: t("wrapped.guild.story.finale.line"),
      nick: null,
      facts: compact([
        stats.loots.total > 0 && {
          label: t("wrapped.story.title.loots"),
          value: formatWrappedCount(stats.loots.total),
        },
        stats.loots.legends > 0 && {
          label: t("wrapped.story.title.legends"),
          value: formatWrappedCount(stats.loots.legends),
        },
        stats.kills.total > 0 && {
          label: t("wrapped.story.title.kills"),
          value: formatWrappedCount(stats.kills.total),
        },
        stats.standing && {
          label: t("wrapped.guild.story.standing.label"),
          value: standingText(stats.standing, t),
        },
      ]),
      roast: t("wrapped.guild.story.finale.roast"),
    },
  ];
};
