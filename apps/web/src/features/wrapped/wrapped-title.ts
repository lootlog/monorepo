import {
  wrappedTitleFamily,
  type WrappedTitle,
  type WrappedTitleFamily,
} from "@lootlog/domain/wrapped";
import type { PublicWrappedResponseDtoOutput } from "@lootlog/client/main";
import type { WrappedStyle } from "@lootlog/schema/wrapped";
import type { TFunction } from "i18next";
import type wrappedTitleNames from "@lootlog/ui/i18n/translations/wrapped-titles.json";
import type wrappedCopy from "@/i18n/translations/wrapped.json";
import { formatCount, formatIsoWeekday } from "./wrapped-format";

export type WrappedStats = Pick<
  PublicWrappedResponseDtoOutput,
  | "year"
  | "character"
  | "loots"
  | "kills"
  | "people"
  | "pvp"
  | "online"
  | "title"
>;

type LineFigures = Record<string, string | number | undefined>;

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

const count = (value: number | undefined) => formatCount(value ?? 0);

const activeCharacters = ({ kills }: WrappedStats) =>
  kills.characters.filter((character) => character.kills > 0);

const unluckyNpc = ({ kills }: WrappedStats) => ({
  npc: kills.unluckiestNpc?.name,
  kills: count(kills.unluckiestNpc?.kills),
});

const drought = ({ loots }: WrappedStats) => ({
  days: count(loots.longestDrought?.days),
});

const killStreak = ({ kills }: WrappedStats) => ({
  days: count(kills.longestDayStreak),
});

const marathon = ({ kills }: WrappedStats) => ({
  hours: count(kills.longestMarathonHours),
});

const distinctNpcs = ({ kills }: WrappedStats) => ({
  count: count(kills.distinctNpcs),
});

const characters = (stats: WrappedStats) => ({
  count: count(activeCharacters(stats).length),
});

const LINE_FIGURES: Partial<
  Record<WrappedTitle, (stats: WrappedStats) => LineFigures>
> = {
  oneSitting: ({ online }) => ({
    hours: count(Math.floor((online?.longestSessionMinutes ?? 0) / 60)),
  }),
  unstoppable: ({ pvp }) => ({ count: count(pvp?.longestWinStreak) }),
  bestiary: distinctNpcs,
  curiousOfWorld: distinctNpcs,
  mower: ({ kills }) => ({ kills: count(kills.recordHour?.kills) }),
  noDayOff: killStreak,
  likeClockwork: killStreak,
  sisyphus: unluckyNpc,
  unlucky: unluckyNpc,
  drought,
  longFast: drought,
  privateSponsor: ({ loots }) => ({
    name: loots.topTaker?.name,
    count: count(loots.topTaker?.legends),
  }),
  inseparable: ({ people }) => ({ name: people.crew[0]?.name }),
  giantSlayer: ({ pvp }) => ({ levels: count(pvp?.giantSlain?.levelGap) }),
  nightmare: ({ pvp }) => ({ name: pvp?.favouriteVictim?.name }),
  favouriteTarget: ({ pvp }) => ({ name: pvp?.nemesis?.name }),
  nineLives: ({ pvp }) => ({
    count: count(
      pvp?.legendaryBonuses.find((entry) => entry.bonus === "lastheal")?.count,
    ),
  }),
  untouchable: ({ pvp }) => ({ count: count(pvp?.evasions) }),
  shieldWall: ({ pvp }) => ({ count: count(pvp?.blocks) }),
  brawler: ({ pvp }) => ({ count: count(pvp?.battles) }),
  attendance: ({ online }) => ({ days: count(online?.longestDayStreak) }),
  dayOfGlory: ({ loots }) => ({ count: count(loots.bestDay?.legends) }),
  marathon,
  oneMoreRound: marathon,
  oneManArmy: characters,
  fullWardrobe: characters,
  globetrotter: (stats) => ({
    count: count(
      new Set(activeCharacters(stats).map((character) => character.world)).size,
    ),
  }),
  everybodyKnows: ({ people }) => ({ count: count(people.distinct) }),
  calendarChosen: ({ loots }) => ({
    weekday: loots.luckyWeekday
      ? formatIsoWeekday(loots.luckyWeekday.weekday)
      : undefined,
  }),
  regular: ({ loots }) => ({ npc: loots.luckyNpc?.name }),
};

type TitleLines = (typeof wrappedCopy)["titleLines"];

type TitleNames = typeof wrappedTitleNames;

const nameOf = (title: keyof TitleNames) => `wrappedTitles.${title}` as const;

const lineOf = (title: keyof TitleLines) =>
  `wrapped.titleLines.${title}` as const;

export const wrappedTitleOf = (stats: WrappedStats, t: TFunction) => {
  return {
    title: t(nameOf(stats.title)),
    line: t(lineOf(stats.title), LINE_FIGURES[stats.title]?.(stats)),
  };
};

export const wrappedTitleStyle = (stats: WrappedStats) =>
  FAMILY_STYLE[wrappedTitleFamily(stats.title)];
