import { Button } from "@lootlog/ui/components/button";
import { FilterCount } from "@lootlog/ui/components/filter-count";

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
  section?: LootFilterSectionKey;
};

export const LootFilterCategories = ({ fields, section }: Props) => {
  const { t } = fields;

  return LOOT_FILTER_SECTIONS.map(({ key, titleKey, icon: Icon }) => {
    if (section && section !== key) return null;

    const { count, clear } = getLootFilterSectionState(fields, key);

    return (
      <section
        className={section ? undefined : "border-t border-sidebar-border"}
        key={key}
        aria-label={t(titleKey)}
      >
        <div
          data-slot="loot-filter-heading"
          className="flex min-h-10 items-center gap-2 pl-4 pr-2"
        >
          <Icon aria-hidden className="size-4 text-muted-foreground" />
          <h3 className={LOOT_FILTER_CATEGORY_CLASS}>{t(titleKey)}</h3>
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
        <div className="space-y-3 px-4 pb-4">
          {key === "npc" && <LootNpcFilters {...fields} />}
          {key === "item" && <LootItemFilters {...fields} />}
          {key === "player" && <LootPlayerFilters {...fields} />}
        </div>
      </section>
    );
  });
};
