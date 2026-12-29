import { formatStatisticsHour } from "@/components/common/kill-analytics/format-statistics-date";
import { formatWrappedCount } from "@lootlog/schema/wrapped-headline";
import { compact, upperFirst } from "es-toolkit";
import type { TFunction } from "i18next";
import { formatDayMonth, localDateOfInstant } from "./wrapped-format";
import type {
  ListScreen,
  RevealScreen,
  StatementScreen,
  WrappedFact,
  WrappedScreen,
} from "./wrapped-screen";

export type RareLegend = {
  itemName: string;
  itemIcon: string;
  npcName: string | null;
  npcIcon: string | null;
  npcType: string | null;
  world: string;
  droppedAt: string;
  partySize: number;
  lootlogDrops: number;
  character?: string | null;
  ownerName?: string | null;
};

type LegendVoice = {
  teaser: string;
  teaserSub: (first: number) => string;
  bestSuffix: string;
  listTitle: string;
};

const legendFacts = (legend: RareLegend, t: TFunction): WrappedFact[] =>
  compact([
    legend.npcName !== null && {
      label: t("wrapped.story.legend.from"),
      value: legend.npcType
        ? t("wrapped.story.legend.npc", {
            name: legend.npcName,
            type: t(`npcType.${legend.npcType}`),
          })
        : legend.npcName,
    },
    {
      label: t("wrapped.story.legend.when"),
      value: t("wrapped.story.legend.moment", {
        date: formatDayMonth(localDateOfInstant(legend.droppedAt)),
        time: formatStatisticsHour(legend.droppedAt),
      }),
    },
    legend.ownerName !== null &&
      legend.ownerName !== undefined && {
        label: t("wrapped.story.legend.owner"),
        value: legend.ownerName,
      },
    {
      label: t("wrapped.story.legend.party"),
      value: compact([
        legend.character,
        upperFirst(legend.world),
        legend.partySize > 1
          ? t("wrapped.story.legend.partySize", { count: legend.partySize })
          : t("wrapped.story.legend.solo"),
      ]).join(", "),
    },
  ]);

const revealOf = (
  legend: RareLegend,
  rank: number,
  t: TFunction,
  voice: LegendVoice,
): RevealScreen => {
  const isBest = rank === 1;

  const drops = t("wrapped.story.legend.drops", {
    count: legend.lootlogDrops,
    drops: formatWrappedCount(legend.lootlogDrops),
  });

  return {
    kind: "reveal",
    id: `legend-${rank}`,
    chapter: "legends",
    label: legend.itemName,
    tone: "ember",
    rank,
    isBest,
    place: isBest
      ? t("wrapped.story.legend.best")
      : t("wrapped.story.legend.place", { rank }),
    name: legend.itemName,
    line: isBest ? `${drops} ${voice.bestSuffix}` : drops,
    art: { kind: "item", icon: legend.itemIcon },
    companion: legend.npcIcon ? { kind: "npc", icon: legend.npcIcon } : null,
    facts: legendFacts(legend, t),
  };
};

export const legendCountdown = (
  legends: readonly RareLegend[],
  t: TFunction,
  voice: LegendVoice,
): WrappedScreen[] => {
  const reveals = legends
    .map((legend, index) => revealOf(legend, index + 1, t, voice))
    .reverse();

  if (reveals.length < 2) return reveals;

  const teaser: StatementScreen = {
    kind: "statement",
    id: "legendTeaser",
    chapter: "legends",
    label: voice.teaser,
    tone: "ember",
    text: voice.teaser,
    sub: voice.teaserSub(reveals.length),
  };

  const list: ListScreen = {
    kind: "list",
    id: "legendList",
    chapter: "legends",
    label: voice.listTitle,
    tone: "ember",
    title: voice.listTitle,
    isRanked: true,
    rows: legends.map((legend) => ({
      label: legend.itemName,
      value: t("wrapped.story.legendList.drops", {
        drops: formatWrappedCount(legend.lootlogDrops),
      }),
      art: { kind: "item", icon: legend.itemIcon },
    })),
    footer: t("wrapped.story.legendList.footer"),
  };

  return [teaser, ...reveals, list];
};
