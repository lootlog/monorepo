import { cn } from "cn";
import type { ReactNode } from "react";
import { observeTopBarGlass } from "@lootlog/ui/lib/observe-top-bar-glass";
import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { FilterBarContext } from "@lootlog/ui/components/filter-bar-context";

type FilterToolbarProps = {
  ariaLabel?: string;
  search?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
};

const FILTER_BAR_HEIGHT_PROPERTY = "--filter-bar-height";

const publishFilterBarHeight = (bar: HTMLDivElement) => {
  const container = bar.parentElement;

  if (!container) return;

  const measure = () =>
    container.style.setProperty(
      FILTER_BAR_HEIGHT_PROPERTY,
      `${bar.getBoundingClientRect().height}px`,
    );

  const observer = new ResizeObserver(measure);

  measure();
  observer.observe(bar);

  return () => {
    observer.disconnect();
    container.style.removeProperty(FILTER_BAR_HEIGHT_PROPERTY);
  };
};

const attachFilterToolbar = (bar: HTMLDivElement | null) => {
  if (!bar) return;

  const stopPublishing = publishFilterBarHeight(bar);
  const stopObserving = observeTopBarGlass(bar);

  return () => {
    stopPublishing?.();
    stopObserving?.();
  };
};

export const FilterToolbar = ({
  ariaLabel,
  search,
  children,
  footer,
}: FilterToolbarProps) => (
  <div
    ref={attachFilterToolbar}
    data-list-tile
    className="glass-bar sticky top-(--page-sticky-top) z-20"
  >
    {(search || children) && (
      <div
        role={ariaLabel ? "group" : undefined}
        aria-label={ariaLabel}
        data-inline-search-bar
        className={cn(
          "flex min-h-[var(--filter-bar-min-height,3rem)] flex-wrap items-center gap-x-4 gap-y-2 py-[var(--filter-bar-padding-y,0.5rem)] transition-colors has-[[data-slot=inline-search]_input:focus-visible]:border-primary motion-reduce:transition-none",
          LIST_TILE_RULE_CLASS,
          LIST_TILE_INSET_CLASS,
        )}
      >
        <FilterBarContext value>
          {search}
          {children && (
            <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-1">
              {children}
            </div>
          )}
        </FilterBarContext>
      </div>
    )}
    {footer}
  </div>
);
