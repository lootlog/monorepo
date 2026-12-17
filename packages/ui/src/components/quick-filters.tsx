import { QuickFilterPills } from "./quick-filter-pills";
import type { ComponentProps } from "react";
import { BookmarkPlus } from "lucide-react";
import { Button } from "./button";

type QuickFiltersProps = ComponentProps<typeof QuickFilterPills> & {
  title: string;
  saveLabel: string;
  onSave?: () => void;
};

export function QuickFilters({
  title,
  filters,
  saveLabel,
  removeLabel,
  onSave,
}: QuickFiltersProps) {
  return (
    <section aria-label={title} className="border-b border-sidebar-border">
      <div className="flex h-11 items-center gap-1 pr-2 pl-4">
        <h3 className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium">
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
      <QuickFilterPills filters={filters} removeLabel={removeLabel} />
    </section>
  );
}
