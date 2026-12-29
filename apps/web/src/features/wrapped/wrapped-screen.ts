import { formatIsoWeekday } from "@/components/common/kill-analytics/format-statistics-date";
import { formatWrappedCount } from "@lootlog/schema/wrapped-headline";
import { compact, orderBy } from "es-toolkit";
import type { TFunction } from "i18next";
import {
  formatDayMonth,
  formatHourSpan,
  formatMonth,
  formatMonthGenitive,
  formatMonthInitial,
  formatWeekdayOfDate,
  localDateOfInstant,
  partialYearStartMonth,
} from "./wrapped-format";

type WrappedTone = "gold" | "ember" | "frost" | "night" | "blood";

export type WrappedChapter =
  | "intro"
  | "loots"
  | "legends"
  | "unlucky"
  | "kills"
  | "roster"
  | "online"
  | "people"
  | "pvp"
  | "awards"
  | "standing"
  | "finale";

export type Say = (
  key: string,
  figures?: Record<string, string | number>,
) => string;

export type WrappedArt = { kind: "item" | "npc" | "outfit"; icon: string };

export type WrappedFact = { label: string; value: string };

export type WrappedListRow = WrappedFact & {
  art?: WrappedArt;
  isMarked?: boolean;
};

export type WrappedBar = { label: string; value: number };

type WrappedMonthBar = {
  month: number;
  label: string;
  share: number;
  isPeak: boolean;
};

type WrappedRarityCell = {
  rarity: "UNIQUE" | "HEROIC" | "LEGENDARY";
  label: string;
  value: number;
};

export type WrappedFigure =
  | { kind: "bars"; bars: WrappedBar[] }
  | { kind: "hours"; hours: number[] }
  | { kind: "months"; months: WrappedMonthBar[] }
  | { kind: "rarity"; cells: WrappedRarityCell[] }
  | { kind: "crowd" };

export type WrappedHeadline = { text: string; count: number | null };

type ScreenBase = {
  id: string;
  chapter: WrappedChapter;
  label: string;
  tone: WrappedTone;
  roast?: string;
};

export type StatementScreen = ScreenBase & {
  kind: "statement";
  lead?: string;
  text: string;
  sub?: string;
};

export type NumberScreen = ScreenBase & {
  kind: "number";
  lead: string;
  headline: WrappedHeadline;
  unit?: string;
  sub?: string;
  figure?: WrappedFigure;
};

export type RevealScreen = ScreenBase & {
  kind: "reveal";
  rank?: number;
  isBest: boolean;
  place: string;
  name: string;
  line: string;
  art: WrappedArt | null;
  companion: WrappedArt | null;
  facts: WrappedFact[];
};

export type ListScreen = ScreenBase & {
  kind: "list";
  title: string;
  isRanked: boolean;
  rows: WrappedListRow[];
  footer?: string;
};

export type TitleScreen = ScreenBase & {
  kind: "title";
  lead: string;
  title: string;
  line: string;
  nick: string | null;
  facts: WrappedFact[];
};

export type WrappedScreen =
  | StatementScreen
  | NumberScreen
  | RevealScreen
  | ListScreen
  | TitleScreen;

type SinceLead =
  | "wrapped.story.unlucky"
  | "wrapped.story.kills"
  | "wrapped.story.online"
  | "wrapped.guild.story.kills";

type BestDay = { date: string; legends: number; heroic: number };

type LegendDrop = { itemName: string; itemIcon: string; droppedAt: string };

type LuckLoots = {
  firstLegend: LegendDrop | null;
  luckyNpc: { name: string } | null;
  bestMonth: { month: number } | null;
  luckyMap: { name: string } | null;
  richestFight?: { legends: number; npcName: string | null } | null;
  luckyHour?: { hour: number } | null;
  luckyWeekday?: { weekday: number } | null;
};

const MAX_LIST_ROWS = 5;

const MAX_BARS = 5;

const FITTING_WORD = 11;

export const countHeadline = (count: number): WrappedHeadline => ({
  text: formatWrappedCount(count),
  count,
});

export const textHeadline = (text: string): WrappedHeadline => ({
  text,
  count: null,
});

export const tier = <Value>(
  amount: number,
  tiers: ReadonlyArray<readonly [number, Value]>,
  fallback: Value,
) => tiers.find(([minimum]) => amount >= minimum)?.[1] ?? fallback;

export const leadSince = (
  t: TFunction,
  screen: SinceLead,
  trackedSince: string | null,
  year: number,
) => {
  const month = partialYearStartMonth(trackedSince, year);

  return month === null
    ? t(`${screen}.lead`)
    : t(`${screen}.leadSince`, { month: formatMonthGenitive(month) });
};

export const rarityFigure = (
  loots: { unique: number; heroic: number; legends: number },
  t: TFunction,
): WrappedFigure => ({
  kind: "rarity",
  cells: [
    {
      rarity: "UNIQUE",
      label: t("wrapped.story.loots.unique"),
      value: loots.unique,
    },
    {
      rarity: "HEROIC",
      label: t("wrapped.story.loots.heroic"),
      value: loots.heroic,
    },
    {
      rarity: "LEGENDARY",
      label: t("wrapped.story.loots.legends"),
      value: loots.legends,
    },
  ],
});

export const monthsFigure = (
  months: ReadonlyArray<{ month: number; kills: number }>,
): WrappedFigure => {
  const busiest = Math.max(...months.map(({ kills }) => kills), 1);

  return {
    kind: "months",
    months: months.map(({ month, kills }) => ({
      month,
      label: formatMonthInitial(month),
      share: kills / busiest,
      isPeak: kills === busiest,
    })),
  };
};

export const countLabel = (
  t: TFunction,
  unit: "legends" | "heroics" | "days" | "hours" | "levels",
  count: number,
) => t(`wrapped.count.${unit}`, { count, amount: formatWrappedCount(count) });

const bestDayLoots = (day: BestDay, t: TFunction) => {
  const legends = countLabel(t, "legends", day.legends);
  const heroics = countLabel(t, "heroics", day.heroic);

  if (day.legends > 0 && day.heroic > 0) {
    return t("wrapped.story.bestDay.both", { legends, heroics });
  }

  return day.legends > 0 ? legends : heroics;
};

export const bestDayUnit = (day: BestDay, t: TFunction) =>
  t("wrapped.story.bestDay.unit", {
    weekday: formatWeekdayOfDate(day.date),
    loots: bestDayLoots(day, t),
  });

export const luckRows = (
  loots: LuckLoots,
  t: TFunction,
  firstLegendLabel:
    | "wrapped.story.luck.firstLegend"
    | "wrapped.story.luck.firstCaughtLegend",
): WrappedListRow[] =>
  compact([
    loots.richestFight && {
      label: t("wrapped.story.luck.richestFight", {
        context: loots.richestFight.npcName === null ? "unnamed" : undefined,
        npc: loots.richestFight.npcName,
      }),
      value: t("wrapped.story.luck.richestFightLegends", {
        count: loots.richestFight.legends,
      }),
    },
    loots.firstLegend && {
      label: t(firstLegendLabel, {
        date: formatDayMonth(localDateOfInstant(loots.firstLegend.droppedAt)),
      }),
      value: loots.firstLegend.itemName,
      art: { kind: "item" as const, icon: loots.firstLegend.itemIcon },
    },
    loots.luckyNpc && {
      label: t("wrapped.story.luck.luckyNpc"),
      value: loots.luckyNpc.name,
    },
    loots.luckyHour && {
      label: t("wrapped.story.luck.luckyHour"),
      value: formatHourSpan(loots.luckyHour.hour),
    },
    loots.luckyWeekday && {
      label: t("wrapped.story.luck.luckyWeekday"),
      value: formatIsoWeekday(loots.luckyWeekday.weekday),
    },
    loots.bestMonth && {
      label: t("wrapped.story.luck.bestMonth"),
      value: formatMonth(loots.bestMonth.month),
    },
    loots.luckyMap && {
      label: t("wrapped.story.luck.luckyMap"),
      value: loots.luckyMap.name,
    },
  ]).slice(0, MAX_LIST_ROWS);

export const recordDayRow = (
  day: { date: string; kills: number },
  t: TFunction,
): WrappedFact => ({
  label: t("wrapped.story.killRecords.recordDay", {
    date: formatDayMonth(day.date),
  }),
  value: formatWrappedCount(day.kills),
});

export const topBars = (bars: readonly WrappedBar[]) =>
  orderBy(
    bars.filter((bar) => bar.value > 0),
    [(bar) => bar.value],
    ["desc"],
  ).slice(0, MAX_BARS);

export const topShare = (rank: { players: number; ahead: number }) => {
  const share = ((rank.ahead + 1) / rank.players) * 100;

  if (share >= 10) return String(Math.ceil(share));

  return (Math.max(1, Math.ceil(share * 10)) / 10)
    .toFixed(1)
    .replace(".", ",")
    .replace(/,0$/, "");
};

export const textFit = (text: string, fittingWord = FITTING_WORD) => {
  const longestWord = Math.max(
    ...text.split(/\s+/).map((word) => [...word].length),
  );

  return Math.min(1, fittingWord / longestWord);
};

export const SCREEN_SECONDS: Record<WrappedScreen["kind"], number> = {
  statement: 5,
  number: 7,
  reveal: 9,
  list: 10,
  title: 0,
};
