import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import {
  Collapsible,
  CollapsibleContent,
} from "@lootlog/ui/components/collapsible";
import { DisclosureTrigger } from "@/components/common/disclosure-trigger";
import { ItemsByRarity } from "@/components/catalog/items-by-rarity";
import { t } from "@/i18n/messages";

export function NpcRetiredDrops({
  items,
}: {
  items: readonly CatalogItemDtoOutput[];
}) {
  return (
    <Collapsible className="flex flex-col gap-3 border-t border-border/50 pt-4">
      <h3 className="text-sm font-semibold">
        <DisclosureTrigger className="font-semibold">
          {t("catalog.retiredDropsTitle")}
          <span className="text-xs font-medium text-muted-foreground tabular-nums">
            {items.length}
          </span>
        </DisclosureTrigger>
      </h3>
      <CollapsibleContent animated>
        <div className="flex flex-col gap-6 pb-1">
          <p className="text-sm text-muted-foreground">
            {t("catalog.retiredDropsDescription")}
          </p>
          <ItemsByRarity items={items} idPrefix="npc-retired-drops" />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
