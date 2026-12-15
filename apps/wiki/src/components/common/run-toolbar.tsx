import type { ReactNode } from "react";
import { FilterToolbar } from "@lootlog/ui/components/filter-toolbar";

type RunToolbarProps = {
  ariaLabel: string;
  status: ReactNode;
  children: ReactNode;
};

export function RunToolbar({ ariaLabel, status, children }: RunToolbarProps) {
  return (
    <FilterToolbar
      ariaLabel={ariaLabel}
      search={
        <div
          aria-live="polite"
          className="flex min-w-48 flex-1 flex-col gap-1.5 text-xs text-pretty text-muted-foreground"
        >
          {status}
        </div>
      }
    >
      <div className="flex flex-wrap items-center justify-end gap-2">
        {children}
      </div>
    </FilterToolbar>
  );
}
