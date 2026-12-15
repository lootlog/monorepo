import { Link } from "@tanstack/react-router";
import { ChevronLink } from "@lootlog/ui/components/chevron-link";
import { ArticleSection } from "@/components/article/article-section";
import { ItemsByRarity } from "@/components/catalog/items-by-rarity";
import { NpcPortrait } from "@/components/common/npc-portrait";
import { NpcKindLevel } from "@/components/npcs/npc-kind-level";
import { t } from "@/i18n/messages";
import { npcPageParams } from "@/lib/catalog-links";
import type { EventDropPool } from "@/lib/event-drop-pools";
import { EventMonsterPill } from "./event-monster-pill";

export function EventDropPoolSection({ pool }: { pool: EventDropPool }) {
  const { id, monsters, items } = pool;
  const [only, ...others] = monsters;

  if (only && others.length === 0) {
    return (
      <ArticleSection
        id={id}
        title={only.name}
        count={items.length}
        media={<NpcPortrait icon={only.icon} size="sm" />}
        description={<NpcKindLevel npc={only} />}
        action={
          <ChevronLink
            render={<Link to="/npcs/$npcSlug" params={npcPageParams(only)} />}
          >
            {t("home.open")}
          </ChevronLink>
        }
      >
        <ItemsByRarity items={items} idPrefix={id} />
      </ArticleSection>
    );
  }

  return (
    <ArticleSection
      id={id}
      title={
        only
          ? t("catalog.eventSharedItems", { count: monsters.length })
          : t("catalog.eventOtherItems")
      }
      count={items.length}
    >
      {only ? (
        <ul
          aria-label={t("catalog.eventSharedItemsSources")}
          className="flex flex-wrap gap-2"
        >
          {monsters.map((monster) => (
            <li key={monster.key} className="min-w-0">
              <EventMonsterPill monster={monster} />
            </li>
          ))}
        </ul>
      ) : null}
      <ItemsByRarity items={items} idPrefix={id} />
    </ArticleSection>
  );
}
