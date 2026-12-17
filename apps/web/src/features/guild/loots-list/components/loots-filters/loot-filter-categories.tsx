import { Button } from "@lootlog/ui/components/button";
import { FilterCount } from "@lootlog/ui/components/filter-count";
import { cn } from "cn";
import {
  LOOT_FILTER_CATEGORY_CLASS,
  LOOT_FILTER_SECTIONS,
  getLootFilterSectionState,
  type LootFilterSectionKey,
} from "./loot-filter-sections";
import type { useLootFilterFields } from "./use-loot-filter-fields";
import { LootItemFilters } from "./loot-item-filters";
import { LootNpcFilters } from "./loot-npc-filters";
import { LootPlayerFilters } from "./loot-player-filters";

type Props = {
  fields: ReturnType<typeof useLootFilterFields>;
  onHeading?: (
    key: LootFilterSectionKey,
    node: HTMLHeadingElement | null,
  ) => void;
};

export const LootFilterCategories = ({ fields, onHeading }: Props) => {
  const { t } = fields;

  return LOOT_FILTER_SECTIONS.map(({ key, titleKey, icon: Icon }) => {
    const { count, clear } = getLootFilterSectionState(fields, key);

    return (
      <section key={key} aria-label={t(titleKey)}>
        <div className="flex min-h-9 items-center gap-2 pl-4 pr-2">
          <h3
            className={cn(
              LOOT_FILTER_CATEGORY_CLASS,
              "scroll-mt-3 rounded-sm focus-visible:ring-2 focus-visible:ring-ring",
            )}
            tabIndex={-1}
            ref={(node) => onHeading?.(key, node)}
          >
            <Icon className="size-4" aria-hidden="true" />
            {t(titleKey)}
          </h3>
          <FilterCount count={count} />
          {count > 0 && (
            <Button
              variant="ghost"
              size="xs"
              className="ml-auto text-muted-foreground"
              aria-label={t("loots.filtersPanel.clearSection", {
                section: t(titleKey),
              })}
              onClick={clear}
            >
              {t("loots.filtersPanel.clear")}
            </Button>
          )}
        </div>
        <div className="space-y-3 px-4 pt-1 pb-4">
          {key === "npc" && <LootNpcFilters {...fields} />}
          {key === "item" && <LootItemFilters {...fields} />}
          {key === "player" && <LootPlayerFilters {...fields} />}
        </div>
      </section>
    );
  });
};
