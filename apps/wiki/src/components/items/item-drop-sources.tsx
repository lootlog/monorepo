import { Link } from "@tanstack/react-router";
import { sortBy } from "es-toolkit";
import type { CatalogItemDtoOutput } from "@lootlog/client/catalog";
import { cn } from "cn";
import { ArticleSection } from "@/components/article/article-section";
import { DropRateMethod } from "@/components/catalog/drop-rate-method";
import { ItemDropRate } from "@/components/catalog/item-drop-rate";
import { NpcPortrait } from "@/components/common/npc-portrait";
import { t } from "@/i18n/messages";
import { npcPageParams } from "@/lib/catalog-links";
import { NpcKindLevel } from "@/components/npcs/npc-kind-level";
import { ITEM_LIST_CLASS, ITEM_ROW_CLASS } from "@/lib/item-list-layout";
import { LIST_TILE_HOVER_CLASS } from "@lootlog/ui/lib/list-tile";
import { npcKindColorStyle, npcKindOf } from "@/lib/npc-types";

export function ItemDropSources({
  sources,
}: {
  sources: CatalogItemDtoOutput["droppedBy"];
}) {
  return (
    <ArticleSection
      id="item-drop-sources"
      title={t("catalog.droppedByTitle")}
      count={sources.length > 1 ? sources.length : undefined}
    >
      {sources.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {t("catalog.noSourcesYet")}
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          <ul className={ITEM_LIST_CLASS}>
            {sortBy(sources, [({ retired }) => retired]).map((npc) => {
              const kind = npcKindOf(npc);

              return (
                <li key={npc.key}>
                  <div
                    data-list-tile
                    style={kind ? npcKindColorStyle(kind) : undefined}
                    className={cn(
                      "relative",
                      ITEM_ROW_CLASS,
                      LIST_TILE_HOVER_CLASS,
                      npc.retired && "opacity-70",
                    )}
                  >
                    <NpcPortrait
                      icon={npc.icon}
                      size="xs"
                      className="rounded-md border-2 border-(--npc-type,var(--border))/60"
                    />
                    <span className="flex min-w-0 flex-1 flex-col gap-1">
                      <Link
                        to="/npcs/$npcSlug"
                        params={npcPageParams(npc)}
                        className="truncate text-sm/tight font-semibold text-foreground outline-none after:absolute after:inset-0 hover:underline focus-visible:underline focus-visible:after:ring-2 focus-visible:after:ring-ring"
                      >
                        {npc.name}
                      </Link>
                      <span className="flex min-w-0 items-center gap-2 truncate text-xs text-muted-foreground">
                        <span className="truncate">
                          <NpcKindLevel npc={npc} />
                        </span>
                        {npc.retired ? (
                          <span className="shrink-0">
                            {t("catalog.retiredDrop")}
                          </span>
                        ) : npc.dropRate ? (
                          <span className="relative z-10 shrink-0">
                            <ItemDropRate
                              rate={npc.dropRate}
                              npcType={npc.type}
                            />
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
          {sources.some(({ dropRate }) => dropRate !== null) ? (
            <DropRateMethod />
          ) : null}
        </div>
      )}
    </ArticleSection>
  );
}
