import { X } from "lucide-react";
import { QuickFilterPill } from "./quick-filter-pill";
import { Button } from "@lootlog/ui/components/button";

type QuickFilter = {
  id: string;
  label: string;
  isApplied: boolean;
  onToggle: () => void;
  onRemove?: () => void;
};

type QuickFilterPillsProps = {
  filters: readonly QuickFilter[];
  removeLabel: (label: string) => string;
};

export function QuickFilterPills({
  filters,
  removeLabel,
}: QuickFilterPillsProps) {
  return (
    <div className="flex flex-wrap gap-1.5 px-4 pt-1 pb-4">
      {filters.map((filter) => (
        <div
          key={filter.id}
          className="group/quick-filter flex min-w-0 items-center"
        >
          <QuickFilterPill
            label={filter.label}
            isApplied={filter.isApplied}
            onToggle={filter.onToggle}
          />
          {filter.onRemove ? (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label={removeLabel(filter.label)}
              className="text-muted-foreground opacity-100 transition-opacity sm:opacity-0 sm:group-hover/quick-filter:opacity-100 sm:group-focus-within/quick-filter:opacity-100"
              onClick={filter.onRemove}
            >
              <X aria-hidden="true" className="size-3" />
            </Button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
