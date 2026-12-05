import { formatWrappedCount } from "@lootlog/schema/wrapped-headline";
import { pickWrappedDayPart } from "@lootlog/domain/wrapped";
import { compact, upperFirst } from "es-toolkit";
import type { TFunction } from "i18next";
import { formatDuration } from "@/utils/date/format-duration";
import { formatCompactCount, formatDayMonth } from "./wrapped-format";
import { killsChapter } from "./wrapped-kills";
import { legendCountdown } from "./wrapped-legends";
import { rosterChapter } from "./wrapped-roster";
import {
  bestDayUnit,
  countHeadline,
  leadSince,
  luckRows,
  rarityFigure,
  textHeadline,
  tier,
  topBars,
  topShare,
  type Say,
  type WrappedFact,
  type WrappedScreen,
} from "./wrapped-screen";
import {
  sharedNameOf,
  wrappedTitleOf,
  type SharedPerson,
  type WrappedStats,
} from "./wrapped-title";

export type WrappedAudience = {
  isOwner: boolean;
  fallbackName: string | null;
};

type Chapter = (
  stats: WrappedStats,
  t: TFunction,
  say: Say,
) => Array<WrappedScreen | false | null | undefined>;

const MAX_CREW_ROWS = 6;

const MAX_BONUS_ROWS = 2;

const MIN_CAUGHT_EVERY = 2;

const spokenTo =
  (t: TFunction, audience: WrappedAudience): Say =>
  (key, figures) =>
    t(key, { ...figures, context: audience.isOwner ? undefined : "public" });

const sharedFact = (
  label: string,
  person: SharedPerson | null | undefined,
): WrappedFact | undefined => {
  const name = sharedNameOf(person);

  return name === undefined ? undefined : { label, value: name };
};

const MAX_LEADER_ROWS = 5;

const organizationRanking = (
  place: NonNullable<WrappedStats["loots"]["organizationLegendRank"]>,
  t: TFunction,
): WrappedScreen | false => {
  if (!("leaders" in place) || place.leaders.length === 0) return false;

  const own = { name: t("wrapped.story.organizationRanking.you"), isOwn: true };

  const ranking = [
    ...place.leaders.slice(0, place.place - 1),
    { ...own, legends: place.legends },
    ...place.leaders.slice(place.place - 1),
  ].map((player) => ({
    label: player.name,
    value: formatWrappedCount(player.legends),
    isMarked: "isOwn" in player,
  }));

  const isListed = place.place <= MAX_LEADER_ROWS;

  return {
    kind: "list",
    id: "organizationRanking",
    chapter: "legends",
    label: t("wrapped.story.organizationRanking.label"),
    tone: "ember",
    title: t("wrapped.story.organizationRanking.title", {
      organization: place.organization,
    }),
    isRanked: true,
    rows: isListed
      ? ranking.slice(0, MAX_LEADER_ROWS)
      : ranking.filter((row) => !row.isMarked).slice(0, MAX_LEADER_ROWS),
    footer: isListed
      ? t("wrapped.story.organizationRanking.footer")
      : t("wrapped.story.organizationRanking.footerOutside", {
          place: place.place,
          legends: t("wrapped.count.legends", { count: place.legends }),
        }),
  };
};

const lootsChapter: Chapter = ({ loots }, t, say) => {
  if (loots.total === 0) return [];

  const day = loots.bestDay;
  const luck = luckRows(loots, t, "wrapped.story.luck.firstCaughtLegend");

  return [
    {
      kind: "number",
      id: "loots",
      chapter: "loots",
      label: t("wrapped.story.loots.label"),
      tone: "gold",
      lead: say("wrapped.story.loots.lead"),
      headline: countHeadline(loots.total),
      unit: t("wrapped.story.loots.unit", { count: loots.total }),
      figure: rarityFigure(loots, t),
      roast: t(
        tier(
          loots.legends,
          [
            [100, "wrapped.story.loots.roastMany"],
            [1, "wrapped.story.loots.roastSome"],
          ],
          "wrapped.story.loots.roastNone",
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
        lead: say("wrapped.story.bestDay.lead"),
        headline: textHeadline(formatDayMonth(day.date)),
        unit: bestDayUnit(day, t),
        roast: t(
          tier(
            day.legends,
            [
              [8, "wrapped.story.bestDay.roastMany"],
              [2, "wrapped.story.bestDay.roastSome"],
              [1, "wrapped.story.bestDay.roastOne"],
            ],
            "wrapped.story.bestDay.roastNone",
          ),
        ),
      },
    luck.length > 1 && {
      kind: "list",
      id: "luck",
      chapter: "loots",
      label: say("wrapped.story.luck.title"),
      tone: "gold",
      title: say("wrapped.story.luck.title"),
      isRanked: false,
      rows: luck,
    },
  ];
};

const legendsChapter: Chapter = ({ loots }, t, say) => {
  if (loots.legends === 0) return [];

  const rank = loots.legendRank;
  const place = loots.organizationLegendRank;

  const caughtEvery = Math.round(
    loots.legends / Math.max(loots.legendsCaught, 1),
  );

  return [
    loots.lootlogLegends > loots.legends && {
      kind: "number",
      id: "lootlogLegends",
      chapter: "legends",
      label: t("wrapped.story.lootlogLegends.label"),
      tone: "ember",
      lead: t("wrapped.story.lootlogLegends.lead"),
      headline: countHeadline(loots.lootlogLegends),
      unit: t("wrapped.story.legends.unit", { count: loots.lootlogLegends }),
      sub: say("wrapped.story.lootlogLegends.sub"),
    },
    {
      kind: "number",
      id: "legends",
      chapter: "legends",
      label: t("wrapped.story.legends.label"),
      tone: "ember",
      lead: say("wrapped.story.legends.lead"),
      headline: countHeadline(loots.legends),
      unit: t("wrapped.story.legends.unit", { count: loots.legends }),
      sub:
        loots.legendsCaught > 0
          ? say(
              caughtEvery >= MIN_CAUGHT_EVERY
                ? "wrapped.story.legends.caughtEvery"
                : "wrapped.story.legends.caught",
              {
                caught: formatWrappedCount(loots.legendsCaught),
                every: caughtEvery,
              },
            )
          : undefined,
    },
    rank && {
      kind: "number",
      id: "legendRank",
      chapter: "legends",
      label: t("wrapped.story.legendRank.label"),
      tone: "ember",
      lead: say("wrapped.story.legendRank.lead"),
      headline: textHeadline(
        t("wrapped.story.legendRank.headline", { share: topShare(rank) }),
      ),
      sub: [
        t("wrapped.story.legendRank.players", {
          players: formatWrappedCount(rank.players),
        }),
        rank.ahead === 0
          ? t("wrapped.story.legendRank.nobodyAhead")
          : say("wrapped.story.legendRank.ahead", {
              ahead: formatWrappedCount(rank.ahead),
            }),
      ].join(" "),
      figure: { kind: "crowd" },
    },
    place && {
      kind: "number",
      id: "organizationRank",
      chapter: "legends",
      label: t("wrapped.story.organizationRank.label"),
      tone: "ember",
      lead:
        "organization" in place
          ? t("wrapped.story.organizationRank.lead", {
              organization: place.organization,
            })
          : t("wrapped.story.organizationRank.lead_public"),
      headline: textHeadline(
        t("wrapped.story.organizationRank.headline", { place: place.place }),
      ),
      unit: t("wrapped.story.organizationRank.unit", {
        count: place.members,
        members: formatWrappedCount(place.members),
      }),
    },
    place && organizationRanking(place, t),
    ...legendCountdown(loots.rarestLegends, t, {
      teaser: t("wrapped.story.legendTeaser.text"),
      teaserSub: (first) => say("wrapped.story.legendTeaser.sub", { first }),
      bestSuffix: say("wrapped.story.legend.bestSuffix"),
      listTitle: say("wrapped.story.legendList.title"),
    }),
  ];
};

const takenLegends = (
  loots: WrappedStats["loots"],
  t: TFunction,
  say: Say,
): WrappedScreen | false => {
  if (loots.legendsToOthers === 0) return false;

  const taker = loots.topTaker;

  return {
    kind: "number",
    id: "takenLegends",
    chapter: "unlucky",
    label: t("wrapped.story.takenLegends.label"),
    tone: "frost",
    lead: say("wrapped.story.takenLegends.lead"),
    headline: countHeadline(loots.legendsToOthers),
    unit: t("wrapped.story.takenLegends.unit", {
      count: loots.legendsToOthers,
    }),
    sub: compact([
      taker &&
        say("wrapped.story.takenLegends.taker", {
          name: sharedNameOf(taker) ?? "",
          legends: t("wrapped.count.legends", { count: taker.legends }),
        }),
      loots.longestDrought &&
        t("wrapped.story.takenLegends.drought", {
          days: t("wrapped.count.days", { count: loots.longestDrought.days }),
        }),
    ]).join(" "),
  };
};

const MIN_UNLUCKY_KILLS = 100;

const unluckyNpc = (
  { kills, year }: WrappedStats,
  t: TFunction,
): WrappedScreen | false => {
  const npc = kills.unluckiestNpc;

  if (!npc || npc.kills < MIN_UNLUCKY_KILLS) return false;

  return {
    kind: "reveal",
    id: "unlucky",
    chapter: "unlucky",
    label: t("wrapped.story.unlucky.label"),
    tone: "frost",
    isBest: false,
    place: leadSince(t, "wrapped.story.unlucky", kills.trackedSince, year),
    name: npc.name,
    line: t("wrapped.story.unlucky.line", {
      count: npc.kills,
      kills: formatWrappedCount(npc.kills),
    }),
    art: npc.icon ? { kind: "npc", icon: npc.icon } : null,
    companion: null,
    facts: [
      {
        label: t("wrapped.story.unlucky.lootlog"),
        value: t("wrapped.count.legends", { count: npc.lootlogLegends }),
      },
      {
        label: t("wrapped.story.unlucky.world"),
        value: upperFirst(npc.world),
      },
    ],
    roast: t(
      tier(
        npc.kills,
        [
          [600, "wrapped.story.unlucky.roastHeavy"],
          [200, "wrapped.story.unlucky.roastMedium"],
        ],
        "wrapped.story.unlucky.roastLight",
      ),
    ),
  };
};

const unluckyChapter: Chapter = (stats, t, say) => [
  unluckyNpc(stats, t),
  takenLegends(stats.loots, t, say),
];

const onlineUnit = (hours: number, t: TFunction) => {
  const unit = t("wrapped.story.online.unit", { count: hours });
  const days = Math.floor(hours / 24);

  return days > 0
    ? t("wrapped.story.online.unitWithDays", {
        unit,
        days: t("wrapped.story.online.fullDays", { count: days }),
      })
    : unit;
};

const onlineChapter: Chapter = ({ online, year }, t) => {
  const hours = Math.floor((online?.minutes ?? 0) / 60);

  if (!online || hours === 0) return [];

  const dayPart = pickWrappedDayPart(online.minutesByHour);
  const busiest = Math.max(...online.minutesByHour, 1);

  const habits = compact([
    online.longestSessionMinutes > 0 &&
      t("wrapped.story.dayPart.longestSession", {
        duration: formatDuration(online.longestSessionMinutes * 60, "human"),
      }),
    online.latestLogout &&
      t("wrapped.story.dayPart.latestLogout", { time: online.latestLogout }),
  ]).join(" ");

  return [
    {
      kind: "number",
      id: "online",
      chapter: "online",
      label: t("wrapped.story.online.label"),
      tone: "night",
      lead: leadSince(t, "wrapped.story.online", online.trackedSince, year),
      headline: countHeadline(hours),
      unit: onlineUnit(hours, t),
      figure: {
        kind: "hours",
        hours: online.minutesByHour.map((minutes) => minutes / busiest),
      },
    },
    dayPart && {
      kind: "statement",
      id: "dayPart",
      chapter: "online",
      label: t("wrapped.story.dayPart.lead"),
      tone: "night",
      lead: t("wrapped.story.dayPart.lead"),
      text: t(`wrapped.dayPart.${dayPart}`),
      sub: habits === "" ? undefined : habits,
      roast: t(
        dayPart === "night"
          ? "wrapped.story.online.roastNight"
          : tier(
              hours,
              [[500, "wrapped.story.online.roastHeavy"]],
              "wrapped.story.online.roastLight",
            ),
      ),
    },
  ];
};

const peopleChapter: Chapter = ({ people, character }, t, say) => {
  if (people.distinct === 0) return [];

  const crew = people.crew
    .filter((teammate) => teammate.loots > 0)
    .slice(0, MAX_CREW_ROWS);

  const duo = people.bestDuo;

  return [
    {
      kind: "number",
      id: "people",
      chapter: "people",
      label: t("wrapped.story.people.label"),
      tone: "frost",
      lead: say("wrapped.story.people.lead"),
      headline: countHeadline(people.distinct),
      unit: t("wrapped.story.people.unit", { count: people.distinct }),
      roast: t(
        tier(
          people.distinct,
          [
            [500, "wrapped.story.people.roastCrowd"],
            [100, "wrapped.story.people.roastCrew"],
          ],
          "wrapped.story.people.roastFew",
        ),
      ),
    },
    duo && {
      kind: "reveal",
      id: "duo",
      chapter: "people",
      label: t("wrapped.story.duo.place"),
      tone: "frost",
      isBest: false,
      place: t("wrapped.story.duo.place"),
      name: duo.name,
      line: compact([
        t("wrapped.story.duo.loots", {
          loots: formatWrappedCount(duo.loots),
        }),
        duo.legends > 0 &&
          t("wrapped.story.duo.legends", {
            legends: formatWrappedCount(duo.legends),
          }),
      ]).join(" "),
      art: duo.icon ? { kind: "outfit", icon: duo.icon } : null,
      companion: character?.icon
        ? { kind: "outfit", icon: character.icon }
        : null,
      facts: [],
    },
    crew.length > 2 && {
      kind: "list",
      id: "crew",
      chapter: "people",
      label: say("wrapped.story.crew.title"),
      tone: "frost",
      title: say("wrapped.story.crew.title"),
      isRanked: true,
      rows: crew.map((teammate) => ({
        label: teammate.name,
        value: formatWrappedCount(teammate.loots),
        art: teammate.icon
          ? { kind: "outfit" as const, icon: teammate.icon }
          : undefined,
      })),
      footer: t("wrapped.story.crew.footer"),
    },
  ];
};

type WrappedPvp = NonNullable<WrappedStats["pvp"]>;

const pvpDetails = (pvp: WrappedPvp, t: TFunction): WrappedFact[] =>
  compact([
    pvp.damageDealt > 0 && {
      label: t("wrapped.story.pvpDetails.damage"),
      value: formatCompactCount(pvp.damageDealt),
    },
    pvp.nemesis &&
      sharedFact(
        t("wrapped.story.pvpDetails.nemesis", { count: pvp.nemesis.losses }),
        pvp.nemesis,
      ),
    pvp.favouriteVictim &&
      sharedFact(
        t("wrapped.story.pvpDetails.victim", {
          count: pvp.favouriteVictim.wins,
        }),
        pvp.favouriteVictim,
      ),
    pvp.giantSlain && {
      label: t("wrapped.story.pvpDetails.giant"),
      value: t("wrapped.count.levels", { count: pvp.giantSlain.levelGap }),
    },
    ...topBars(
      pvp.legendaryBonuses.map((entry) => ({
        label: t(`wrapped.bonuses.${entry.bonus}`),
        value: entry.count,
      })),
    )
      .slice(0, MAX_BONUS_ROWS)
      .map((bonus) => ({
        label: bonus.label,
        value: formatWrappedCount(bonus.value),
      })),
  ]);

const pvpRoast = (pvp: WrappedPvp) => {
  if (pvp.wins >= pvp.losses * 2) return "wrapped.story.pvp.roastDominant";

  return pvp.wins >= pvp.losses
    ? "wrapped.story.pvp.roastPositive"
    : "wrapped.story.pvp.roastNegative";
};

const pvpChapter: Chapter = ({ pvp }, t) => {
  if (!pvp || pvp.wins + pvp.losses === 0) return [];

  const details = pvpDetails(pvp, t);

  return [
    {
      kind: "number",
      id: "pvp",
      chapter: "pvp",
      label: t("wrapped.story.pvp.label"),
      tone: "blood",
      lead: t("wrapped.story.pvp.lead"),
      headline: textHeadline(`${pvp.wins}:${pvp.losses}`),
      unit:
        pvp.longestWinStreak > 1
          ? t("wrapped.story.pvp.unitStreak", { count: pvp.longestWinStreak })
          : t("wrapped.story.pvp.unit"),
      roast: t(pvpRoast(pvp)),
    },
    details.length > 1 && {
      kind: "list",
      id: "pvpDetails",
      chapter: "pvp",
      label: t("wrapped.story.pvpDetails.title"),
      tone: "blood",
      title: t("wrapped.story.pvpDetails.title"),
      isRanked: false,
      rows: details,
    },
  ];
};

const introScreen = (
  stats: WrappedStats,
  t: TFunction,
  say: Say,
  audience: WrappedAudience,
): WrappedScreen => ({
  kind: "statement",
  id: "intro",
  chapter: "intro",
  label: t("wrapped.brand", { year: stats.year }),
  tone: "ember",
  lead: t("wrapped.brand", { year: stats.year }),
  text: say("wrapped.story.intro.text", {
    name:
      stats.character?.name ??
      audience.fallbackName ??
      t("wrapped.story.intro.anonymous"),
    year: stats.year,
  }),
  sub: t("wrapped.story.intro.sub"),
});

const finaleScreens = (
  stats: WrappedStats,
  t: TFunction,
  say: Say,
): WrappedScreen[] => {
  const title = wrappedTitleOf(stats, t);
  const hours = Math.floor((stats.online?.minutes ?? 0) / 60);

  return [
    {
      kind: "statement",
      id: "titleTeaser",
      chapter: "finale",
      label: t("wrapped.story.titleTeaser.text"),
      tone: "gold",
      text: t("wrapped.story.titleTeaser.text"),
      sub: say("wrapped.story.titleTeaser.sub"),
    },
    {
      kind: "title",
      id: "title",
      chapter: "finale",
      label: t("wrapped.story.title.label"),
      tone: "gold",
      lead: say("wrapped.story.title.lead", { year: stats.year }),
      title: title.title,
      line: title.line,
      nick: stats.character?.name ?? null,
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
        stats.pvp &&
          stats.pvp.wins + stats.pvp.losses > 0 && {
            label: t("wrapped.story.title.pvp"),
            value: `${stats.pvp.wins}:${stats.pvp.losses}`,
          },
        hours > 0 && {
          label: t("wrapped.story.title.hours"),
          value: formatWrappedCount(hours),
        },
      ]).slice(0, 4),
      roast: say("wrapped.story.title.roast"),
    },
  ];
};

const CHAPTERS: readonly Chapter[] = [
  lootsChapter,
  legendsChapter,
  unluckyChapter,
  killsChapter,
  rosterChapter,
  onlineChapter,
  peopleChapter,
  pvpChapter,
];

export const buildWrappedScreens = (
  stats: WrappedStats,
  t: TFunction,
  audience: WrappedAudience,
): WrappedScreen[] => {
  const say = spokenTo(t, audience);

  const chapters = CHAPTERS.flatMap((chapter) =>
    compact(chapter(stats, t, say)),
  );

  return chapters.length === 0
    ? []
    : [
        introScreen(stats, t, say, audience),
        ...chapters,
        ...finaleScreens(stats, t, say),
      ];
};
