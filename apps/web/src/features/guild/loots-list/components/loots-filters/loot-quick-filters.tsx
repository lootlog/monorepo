import { Button } from "@lootlog/ui/components/button";
import { QuickFilterActions } from "./quick-filter-actions";
import { LootQuickFilterEditor } from "./loot-quick-filter-editor";
import { Plus } from "lucide-react";
import { useRef, useState } from "react";
import { QuickFilterPill } from "@lootlog/ui/components/quick-filter-pill";
import { QUICK_FILTER_COLORS } from "./quick-filter-colors";
import { cn } from "cn";
import type { LootFiltersState } from "./loot-filter-sections";

type LootQuickFiltersProps = {
  state: LootFiltersState;
};

export const LootQuickFilters = ({ state }: LootQuickFiltersProps) => {
  const { t, allQuickFilters, moveQuickFilter } = state;
  const [creating, setCreating] = useState(false);
  const createButton = useRef<HTMLButtonElement>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [targetId, setTargetId] = useState<string | null>(null);

  return (
    <div className="space-y-2 px-4 py-3">
      <ul className="flex flex-wrap gap-1.5">
        {allQuickFilters.map((filter, index) => {
          const { id, label, icon, filters } = filter;
          const isApplied = state.isQuickFilterApplied(filters);

          return (
            <li
              key={id}
              className={cn(
                "flex min-w-0 grow items-center rounded-lg",
                !filter.isDefault && QUICK_FILTER_COLORS[filter.color],
                dragId === id && "opacity-50",
                dragId &&
                  targetId === id &&
                  dragId !== id &&
                  "ring-2 ring-ring",
              )}
              draggable
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = "move";
                event.dataTransfer.setData("application/x-loot-filter", id);
                setDragId(id);
              }}
              onDragOver={(event) => {
                if (!dragId) return;

                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
              }}
              onDragEnter={() => setTargetId(id)}
              onDragEnd={() => {
                setDragId(null);
                setTargetId(null);
              }}
              onDrop={(event) => {
                if (!dragId) return;

                event.preventDefault();
                moveQuickFilter(dragId, id);
              }}
            >
              <QuickFilterActions
                state={state}
                index={index}
                isApplied={isApplied}
                afterRemoval={createButton}
              >
                <QuickFilterPill
                  icon={icon}
                  label={label}
                  isApplied={isApplied}
                  onToggle={() => state.toggleQuickFilter(filters)}
                  className="flex-1 rounded-r-none pr-0"
                />
              </QuickFilterActions>
            </li>
          );
        })}
      </ul>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="w-full text-muted-foreground"
        ref={createButton}
        onClick={() => setCreating(true)}
      >
        <Plus aria-hidden="true" />
        {t("loots.filtersPanel.quickFilters.create")}
      </Button>
      {creating && (
        <LootQuickFilterEditor
          state={state}
          editingId={null}
          onClose={() => setCreating(false)}
          finalFocus={createButton}
        />
      )}
    </div>
  );
};
