import { cn } from "cn";
import { BookmarkPlus, type LucideIcon, X } from "lucide-react";
import { FILTER_PILL_CLASS } from "@lootlog/ui/lib/filter-pill";
import { toggleVariants } from "@lootlog/ui/lib/toggle-variants";
import { Button } from "@lootlog/ui/components/button";

type QuickFilter = {
  id: string;
  label: string;
  isApplied: boolean;
  onToggle: () => void;
  onRemove?: () => void;
};

type QuickFiltersProps = {
  title: string;
  filters: readonly QuickFilter[];
  saveLabel: string;
  removeLabel: (label: string) => string;
  onSave?: () => void;
  icon?: LucideIcon;
};

export function QuickFilters({
  title,
  filters,
  saveLabel,
  removeLabel,
  onSave,
  icon: Icon,
}: QuickFiltersProps) {
  return (
    <section aria-label={title} className="border-b border-sidebar-border">
      <div className="flex h-11 items-center gap-1 pr-2 pl-4">
        <h3 className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium">
          {Icon ? (
            <Icon aria-hidden="true" className="size-4 text-muted-foreground" />
          ) : null}
          {title}
        </h3>
        {onSave ? (
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="text-primary hover:text-primary"
            onClick={onSave}
          >
            <BookmarkPlus aria-hidden="true" />
            {saveLabel}
          </Button>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-1.5 px-4 pt-1 pb-4">
        {filters.map((filter) => (
          <div key={filter.id} className="group/quick-filter flex items-center">
            <button
              type="button"
              aria-pressed={filter.isApplied}
              onClick={filter.onToggle}
              className={cn(
                toggleVariants({ variant: "outline", size: "sm" }),
                "cursor-pointer",
                FILTER_PILL_CLASS,
              )}
            >
              {filter.label}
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
    </section>
  );
}
