import { linkOptions } from "@tanstack/react-router";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { itemEventSlug } from "@lootlog/domain/item-events";
import { hasItemStat } from "@lootlog/domain/item-stat";
import type { UpgradeLevel } from "@lootlog/domain/item-upgrade";
import { type FactGroup, FactLinks } from "@/components/article/fact-links";
import { t } from "@/i18n/messages";
import {
  CALCULABLE_LEGENDARY_BONUSES,
  isUnbindRarity,
} from "@/lib/calculators";
import { itemEvents } from "@/lib/item-events";
import { findRequiredProfessions } from "@/lib/item-options";
import { BOSS_OPTIONS, itemKindSearch } from "@/lib/items-search";
import {
  findLegendaryBonus,
  SEARCHABLE_LEGENDARY_BONUSES,
} from "@/lib/legendary-bonuses";
import { EMPTY_ITEMS_SEARCH } from "@/navigation/wiki-navigation";

const canBeUnbound = (stat: string) =>
  (hasItemStat(stat, "binds") || hasItemStat(stat, "soulbound")) &&
  !hasItemStat(stat, "permbound");

export function ItemFactLinks({
  item,
  level,
  upgrade,
}: {
  item: Pick<
    CatalogItemDtoOutput,
    "stat" | "type" | "rarity" | "droppedBy" | "event" | "retired"
  >;
  level: number;
  upgrade: UpgradeLevel | undefined;
}) {
  const kind = item.type ? itemKindSearch(item.type) : {};
  const bonus = findLegendaryBonus(item.stat);

  const sourceTypes = BOSS_OPTIONS.filter((type) =>
    item.droppedBy.some((npc) => npc.type === type),
  );

  const events = itemEvents(item.stat);

  const groups: FactGroup[] = [
    {
      id: "professions",
      label: t("item.factProfessions"),
      links: findRequiredProfessions(item.stat).map((profession) => ({
        id: profession,
        label: t(`filters.professions.${profession}`),
        link: linkOptions({
          to: "/items",
          search: { ...EMPTY_ITEMS_SEARCH, ...kind, professions: profession },
        }),
      })),
    },
    {
      id: "bonus",
      label: t("item.factBonus"),
      links:
        bonus &&
        SEARCHABLE_LEGENDARY_BONUSES.some(({ name }) => name === bonus.name)
          ? [
              {
                id: bonus.name,
                label: t(`legendaryBonus.${bonus.name}`),
                link: linkOptions({
                  to: "/items",
                  search: { ...EMPTY_ITEMS_SEARCH, bonuses: bonus.name },
                }),
              },
            ]
          : [],
    },
    {
      id: "sources",
      label: t("item.factSources"),
      links: sourceTypes.map((type) => ({
        id: type,
        label: t(`npcTypes.${type}`),
        link: linkOptions({
          to: "/items",
          search: { ...EMPTY_ITEMS_SEARCH, ...kind, bosses: type },
        }),
      })),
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
    {
      id: "availability",
      label: t("item.factAvailability"),
      links: [
        ...(item.event && events.length === 0
          ? [
              {
                id: "event",
                label: t("item.factEvent"),
                link: linkOptions({
                  to: "/items",
                  search: { ...EMPTY_ITEMS_SEARCH, ...kind, events: "only" },
                }),
              },
            ]
          : []),
        ...(item.retired
          ? [
              {
                id: "retired",
                label: t("item.factRetired"),
                link: linkOptions({
                  to: "/items",
                  search: { ...EMPTY_ITEMS_SEARCH, ...kind, retired: "only" },
                }),
              },
            ]
          : []),
      ],
    },
    {
      id: "calculators",
      label: t("item.factCalculators"),
      links: [
        ...CALCULABLE_LEGENDARY_BONUSES.filter(
          (calculable) => calculable === bonus?.name,
        ).map((calculable) => ({
          id: "legendary",
          label: t("calculators.legendary.title"),
          link: linkOptions({
            to: "/calculators/$calculator",
            params: { calculator: "legendary-bonus" },
            search: {
              bonus: calculable,
              level,
              upgrade: upgrade || undefined,
            },
          }),
        })),
        ...(isUnbindRarity(item.rarity) && canBeUnbound(item.stat)
          ? [
              {
                id: "unbind",
                label: t("calculators.unbind.title"),
                link: linkOptions({
                  to: "/calculators/$calculator",
                  params: { calculator: "unbind" },
                  search: {
                    level,
                    rarity: item.rarity,
                  },
                }),
              },
            ]
          : []),
      ],
    },
  ];

  return <FactLinks label={t("item.facts")} groups={groups} />;
}
