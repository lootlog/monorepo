import { Button } from "@lootlog/ui/components/button";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { Plus } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { cn } from "cn";
import { LootFiltersIconTooltip } from "./loot-filters-icon-tooltip";
import { LootQuickFilterEditor } from "./loot-quick-filter-editor";
import { LootQuickFilters } from "./loot-quick-filters";
import { LootDirectSearchNotice } from "./loot-direct-search-notice";
import { LootFilterCategories } from "./loot-filter-categories";
import {
  LOOT_FILTER_CATEGORY_CLASS,
  type LootFiltersState,
} from "./loot-filter-sections";

export function LootFilterFields({
  state,
  actions,
}: {
  state: LootFiltersState;
  actions?: ReactNode;
}) {
  const { t } = state;
  const [creating, setCreating] = useState(false);
  const createButton = useRef<HTMLButtonElement>(null);

  const fields = (
    <>
      <LootQuickFilters state={state} createButton={createButton} />
      {state.filters.search !== "" && (
        <div className="px-4 pb-4">
          <LootDirectSearchNotice
            term={state.filters.search}
            onClear={() => state.updateFilters({ search: "" })}
          />
        </div>
      )}

      <LootFilterCategories fields={state} />
    </>
  );

  return (
    <>
      <div
        className={cn(
          "flex shrink-0 items-center gap-1 pl-4 pr-2",
          actions
            ? "min-h-(--filter-bar-min-height) border-b border-sidebar-border"
            : "min-h-11",
        )}
      >
        <h3 className={cn(LOOT_FILTER_CATEGORY_CLASS, "mr-auto")}>
          {t("loots.filtersPanel.quickFilters.title")}
        </h3>
        <LootFiltersIconTooltip
          label={t("loots.filtersPanel.quickFilters.create")}
          trigger={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={t("loots.filtersPanel.quickFilters.create")}
              className="shrink-0 text-muted-foreground"
              ref={createButton}
              onClick={() => setCreating(true)}
            >
              <Plus aria-hidden="true" />
            </Button>
          }
        />
        {actions}
      </div>
      {actions ? (
        <ScrollArea className="min-h-0 flex-1">{fields}</ScrollArea>
      ) : (
        fields
      )}
      {creating && (
        <LootQuickFilterEditor
          state={state}
          editingId={null}
          onClose={() => setCreating(false)}
          finalFocus={createButton}
        />
      )}
    </>
  );
}
