import { Link } from "@tanstack/react-router";
import type {
  CatalogDropSourceDtoOutput,
  CatalogItemDtoOutput,
} from "@lootlog/client/catalog";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { NpcPortrait } from "@/components/common/npc-portrait";
import { ItemsByRarity } from "@/components/catalog/items-by-rarity";
import { t } from "@/i18n/messages";
import { NpcKindLevel } from "@/components/npcs/npc-kind-level";
import { npcPageParams } from "@/lib/catalog-links";
import { ArticleSection } from "@/components/article/article-section";

type EventMonsterItemsProps = {
  monster: CatalogDropSourceDtoOutput | undefined;
  items: readonly CatalogItemDtoOutput[];
};

export function EventMonsterItems({ monster, items }: EventMonsterItemsProps) {
  const headingId = `event-monster-${monster?.key ?? "other"}`;

  return (
    <ArticleSection
      id={headingId}
      title={monster ? monster.name : t("catalog.eventOtherItems")}
      media={monster ? <NpcPortrait icon={monster.icon} size="sm" /> : null}
      description={monster ? <NpcKindLevel npc={monster} /> : undefined}
      action={
        monster ? (
          <ChevronLink
            render={
              <Link to="/npcs/$npcSlug" params={npcPageParams(monster)} />
            }
          >
            {t("home.open")}
          </ChevronLink>
        ) : undefined
      }
    >
      <ItemsByRarity items={items} idPrefix={headingId} />
    </ArticleSection>
  );
}
