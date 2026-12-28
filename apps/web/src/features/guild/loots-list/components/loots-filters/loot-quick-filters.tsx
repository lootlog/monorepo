import { QuickFilterActions } from "./quick-filter-actions";
import { type RefObject, useState } from "react";
import { QuickFilterPill } from "@lootlog/ui/components/quick-filter-pill";
import { QUICK_FILTER_COLORS } from "./quick-filter-colors";
import { cn } from "cn";
import type { LootFiltersState } from "./loot-filter-sections";

type LootQuickFiltersProps = {
  state: LootFiltersState;
  createButton: RefObject<HTMLButtonElement | null>;
};

export const LootQuickFilters = ({
  state,
  createButton,
}: LootQuickFiltersProps) => {
  const { allQuickFilters, moveQuickFilter } = state;
  const [dragId, setDragId] = useState<string | null>(null);
  const [targetId, setTargetId] = useState<string | null>(null);

  return (
    <ul className="flex min-w-0 flex-wrap gap-1.5 px-4 pb-3 md:pt-3">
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
              dragId && targetId === id && dragId !== id && "ring-2 ring-ring",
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
                className="flex-1 gap-1 rounded-r-none pr-0 pl-1.5"
              />
            </QuickFilterActions>
          </li>
        );
      })}
    </ul>
  );
};
