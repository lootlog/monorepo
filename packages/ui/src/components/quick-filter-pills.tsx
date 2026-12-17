import { cn } from "cn";
import { Check, X, type LucideIcon } from "lucide-react";
import { FILTER_PILL_CLASS } from "@lootlog/ui/lib/filter-pill";
import { toggleVariants } from "@lootlog/ui/lib/toggle-variants";
import { Button } from "@lootlog/ui/components/button";

type QuickFilter = {
  id: string;
  label: string;
  icon?: LucideIcon;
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
          className={cn(
            "group/quick-filter flex min-w-0 items-center",
            filter.icon && !filter.onRemove && "grow",
          )}
        >
          <button
            type="button"
            aria-pressed={filter.isApplied}
            onClick={filter.onToggle}
            className={cn(
              toggleVariants({ variant: "outline", size: "sm" }),
              "min-w-0 cursor-pointer",
              FILTER_PILL_CLASS,
              filter.icon &&
                "flex-1 border-transparent bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground",
            )}
          >
            {filter.icon &&
              (filter.isApplied ? (
                <Check aria-hidden="true" data-icon="inline-start" />
              ) : (
                <filter.icon aria-hidden="true" data-icon="inline-start" />
              ))}
            <span className="truncate">{filter.label}</span>
          </button>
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
