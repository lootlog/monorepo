import { formatWrappedCount } from "@lootlog/schema/wrapped-headline";
import type { PublicWrappedResponseDtoOutput } from "@lootlog/client/main";
import { compact, orderBy } from "es-toolkit";
import type { TFunction } from "i18next";
import { formatDuration } from "@/utils/date/format-duration";
import {
  formatDayMonth,
  formatHour,
  formatIsoWeekday,
  formatMonth,
  formatMonthGenitive,
  formatWeekdayOfDate,
  localDateOfInstant,
  partialYearStartMonth,
} from "./wrapped-format";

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
  | "awards"
  | "standing"
  | "finale";

export type WrappedRow = {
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

type PersonalLoots = PublicWrappedResponseDtoOutput["loots"];

type LuckLoots = Pick<
  PersonalLoots,
  "firstLegend" | "luckyNpc" | "bestMonth" | "luckyMap"
> &
  Partial<Pick<PersonalLoots, "doubleHit" | "luckyHour" | "luckyWeekday">>;

type SinceKicker =
  | "wrapped.slides.unlucky"
  | "wrapped.slides.kills"
  | "wrapped.slides.online"
  | "wrapped.guild.slides.kills";

export const MAX_ROWS = 4;

const MAX_BARS = 5;

export const countHeadline = (count: number): WrappedHeadline => ({
  text: formatWrappedCount(count),
  count,
  isTitle: false,
});

export const textHeadline = (text: string): WrappedHeadline => ({
  text,
  count: null,
  isTitle: false,
});

export const titleHeadline = (text: string): WrappedHeadline => ({
  text,
  count: null,
  isTitle: true,
});

export const tier = <Value>(
  amount: number,
  tiers: ReadonlyArray<readonly [number, Value]>,
  fallback: Value,
) => tiers.find(([minimum]) => amount >= minimum)?.[1] ?? fallback;

export const kickerSince = (
  t: TFunction,
  slide: SinceKicker,
  trackedSince: string | null,
  year: number,
) => {
  const month = partialYearStartMonth(trackedSince, year);

  return month === null
    ? t(`${slide}.kicker`)
    : t(`${slide}.kickerSince`, { month: formatMonthGenitive(month) });
};

export const rarityRows = (
  loots: Pick<PersonalLoots, "unique" | "heroic" | "legends">,
  t: TFunction,
): WrappedRow[] => [
  {
    label: t("wrapped.slides.loots.unique"),
    value: formatWrappedCount(loots.unique),
    rarity: "uniq",
  },
  {
    label: t("wrapped.slides.loots.heroic"),
    value: formatWrappedCount(loots.heroic),
    rarity: "hero",
  },
  {
    label: t("wrapped.slides.loots.legends"),
    value: formatWrappedCount(loots.legends),
    rarity: "leg",
  },
];

export const luckRows = (loots: LuckLoots, t: TFunction): WrappedRow[] =>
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

export const bestDayUnit = (
  day: NonNullable<PersonalLoots["bestDay"]>,
  t: TFunction,
) =>
  t("wrapped.slides.bestDay.unit", {
    weekday: formatWeekdayOfDate(day.date),
    loots: bestDayLoots(day, t),
  });

export const recordDayRow = (
  day: { date: string; kills: number },
  t: TFunction,
): WrappedRow => ({
  label: t("wrapped.slides.kills.recordDay", {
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

export const headlineLength = (headline: WrappedHeadline) => {
  if (headline.isTitle) return "t";

  if (headline.text.length <= 3) return "s";

  if (headline.text.length <= 5) return "m";

  return headline.text.length <= 7 ? "l" : "x";
};

const FITTING_TITLE_WORD = 8;

export const headlineFit = (
  headline: WrappedHeadline,
  fittingWord = FITTING_TITLE_WORD,
) => {
  if (!headline.isTitle) return 1;

  const longestWord = Math.max(
    ...headline.text.split(" ").map((word) => [...word].length),
  );

  return Math.min(1, fittingWord / longestWord);
};

export const slideDensity = (slide: WrappedSlide) => {
  if (slide.id === "finale") return " dense fin";

  const isDense =
    slide.bars.length > 6 ||
    (slide.bars.length > 0 && slide.rows.length > 2) ||
    slide.rows.length > MAX_ROWS ||
    slide.hours.length > 0;

  return isDense ? " dense" : "";
};
