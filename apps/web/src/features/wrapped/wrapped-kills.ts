import { formatStatisticsHour } from "@/components/common/kill-analytics/format-statistics-date";
import { formatWrappedCount } from "@lootlog/schema/wrapped-headline";
import { compact, maxBy, upperFirst } from "es-toolkit";
import type { TFunction } from "i18next";
import {
  formatDayMonth,
  formatMonth,
  localDateOfInstant,
} from "./wrapped-format";
import {
  countHeadline,
  leadSince,
  monthsFigure,
  recordDayRow,
  textHeadline,
  tier,
  topBars,
  type Say,
  type WrappedFact,
  type WrappedScreen,
  countLabel,
} from "./wrapped-screen";
import type { WrappedStats } from "./wrapped-title";

const MIN_LISTED_NPCS = 3;

const killRecords = ({ kills }: WrappedStats, t: TFunction): WrappedFact[] =>
  compact([
    kills.recordDay && recordDayRow(kills.recordDay, t),
    kills.recordHour && {
      label: t("wrapped.story.killRecords.recordHour", {
        date: formatDayMonth(localDateOfInstant(kills.recordHour.start)),
        time: formatStatisticsHour(kills.recordHour.start),
      }),
      value: formatWrappedCount(kills.recordHour.kills),
    },
    kills.longestMarathonHours > 0 && {
      label: t("wrapped.story.killRecords.marathon"),
      value: countLabel(t, "hours", kills.longestMarathonHours),
    },
    kills.longestDayStreak > 1 && {
      label: t("wrapped.story.killRecords.dayStreak"),
      value: countLabel(t, "days", kills.longestDayStreak),
    },
    kills.distinctNpcs > 0 && {
      label: t("wrapped.story.killRecords.distinct"),
      value: formatWrappedCount(kills.distinctNpcs),
    },
  ]);

const favouriteNpcs = (
  { kills }: WrappedStats,
  t: TFunction,
  say: Say,
): Array<WrappedScreen | false> => {
  const [favourite] = kills.topNpcs;

  if (!favourite) return [];

  return [
    {
      kind: "reveal",
      id: "topNpc",
      chapter: "kills",
      label: say("wrapped.story.topNpc.place"),
      tone: "blood",
      isBest: false,
      place: say("wrapped.story.topNpc.place"),
      name: favourite.name,
      line: t("wrapped.story.topNpc.line", {
        count: favourite.kills,
        kills: formatWrappedCount(favourite.kills),
        share: Math.max(
          1,
          Math.round((favourite.kills / Math.max(kills.total, 1)) * 100),
        ),
      }),
      art: favourite.icon ? { kind: "npc", icon: favourite.icon } : null,
      companion: null,
      facts: [
        {
          label: t("wrapped.story.topNpc.type"),
          value: t(`npcType.${favourite.type}`),
        },
        {
          label: t("wrapped.story.mainCharacter.world"),
          value: upperFirst(favourite.world),
        },
      ],
      roast: say("wrapped.story.topNpc.roast"),
    },
    kills.topNpcs.length >= MIN_LISTED_NPCS && {
      kind: "list",
      id: "topNpcs",
      chapter: "kills",
      label: say("wrapped.story.topNpcs.title"),
      tone: "blood",
      title: say("wrapped.story.topNpcs.title"),
      isRanked: true,
      rows: kills.topNpcs.map((npc) => ({
        label: npc.name,
        value: formatWrappedCount(npc.kills),
        art: npc.icon ? { kind: "npc" as const, icon: npc.icon } : undefined,
      })),
      footer: t("wrapped.story.topNpcs.footer"),
    },
  ];
};

export const killsChapter = (
  stats: WrappedStats,
  t: TFunction,
  say: Say,
): Array<WrappedScreen | false | null | undefined> => {
  const { kills } = stats;

  if (kills.total === 0) return [];

  const records = killRecords(stats, t);
  const peak = maxBy(kills.months, (month) => month.kills);

  return [
    {
      kind: "number",
      id: "kills",
      chapter: "kills",
      label: t("wrapped.story.kills.label"),
      tone: "blood",
      lead: leadSince(t, "wrapped.story.kills", kills.trackedSince, stats.year),
      headline: countHeadline(kills.total),
      unit: t("wrapped.story.kills.unit", { count: kills.total }),
      figure: {
        kind: "bars",
        bars: topBars(
          kills.byType.map((entry) => ({
            label: t(`npcType.${entry.type}`),
            value: entry.kills,
          })),
        ),
      },
      roast: say(
        tier(
          kills.total,
          [
            [10_000, "wrapped.story.kills.roastHeavy"],
            [1500, "wrapped.story.kills.roastMedium"],
          ],
          "wrapped.story.kills.roastLight",
        ),
      ),
    },
    ...favouriteNpcs(stats, t, say),
    peak &&
      kills.months.filter((month) => month.kills > 0).length > 1 && {
        kind: "number",
        id: "killMonths",
        chapter: "kills",
        label: t("wrapped.story.killMonths.lead"),
        tone: "blood",
        lead: t("wrapped.story.killMonths.lead"),
        headline: textHeadline(upperFirst(formatMonth(peak.month))),
        unit: t("wrapped.story.kills.count", {
          count: peak.kills,
          kills: formatWrappedCount(peak.kills),
        }),
        figure: monthsFigure(kills.months),
      },
    records.length > 1 && {
      kind: "list",
      id: "killRecords",
      chapter: "kills",
      label: say("wrapped.story.killRecords.title"),
      tone: "blood",
      title: say("wrapped.story.killRecords.title"),
      isRanked: false,
      rows: records,
    },
  ];
};
