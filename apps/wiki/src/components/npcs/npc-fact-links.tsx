import { linkOptions } from "@tanstack/react-router";
import {
  type CatalogNpcDtoOutput,
  useCatalogControllerGetItems,
} from "@lootlog/client/catalog";
import { itemEventSlug } from "@lootlog/domain/item-events";
import { type FactGroup, FactLinks } from "@/components/article/fact-links";
import { t } from "@/i18n/messages";
import { npcDropsQuery } from "@/lib/catalog-page-queries";
import { itemEvents } from "@/lib/item-events";
import { npcKindLabel, npcKindOf, npcKindSearch } from "@/lib/npc-types";
import { EMPTY_NPCS_SEARCH } from "@/navigation/wiki-navigation";

const SIMILAR_LEVELS = 15;

export function NpcFactLinks({
  npc,
}: {
  npc: Pick<CatalogNpcDtoOutput, "key" | "lvl" | "type" | "icon">;
}) {
  const { data } = useCatalogControllerGetItems(npcDropsQuery(npc.key));
  const kind = npcKindOf(npc);
  const minLevel = Math.max(1, npc.lvl - SIMILAR_LEVELS);
  const maxLevel = npc.lvl + SIMILAR_LEVELS;

  const events = [
    ...new Set((data?.hits ?? []).flatMap(({ stat }) => itemEvents(stat))),
  ];

  const groups: FactGroup[] = [
    {
      id: "similar",
      label: t("npc.factSimilar"),
      links:
        kind && npc.lvl > 0
          ? [
              {
                id: kind,
                label: t("npc.similarKind", {
                  kind: npcKindLabel(kind),
                  min: minLevel,
                  max: maxLevel,
                }),
                link: linkOptions({
                  to: "/npcs",
                  search: {
                    ...EMPTY_NPCS_SEARCH,
                    types: npcKindSearch(kind).types,
                    minLevel,
                    maxLevel,
                  },
                }),
              },
            ]
          : [],
    },
    {
      id: "events",
      label: t("item.events"),
      links: events.map((event) => ({
        id: event,
        label: event,
        link: linkOptions({
          to: "/events/$eventSlug",
          params: { eventSlug: itemEventSlug(event) },
        }),
      })),
    },
  ];

  return <FactLinks label={t("npc.facts")} groups={groups} />;
}
