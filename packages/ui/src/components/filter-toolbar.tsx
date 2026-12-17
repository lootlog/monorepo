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
  mobileLayout?: boolean;
  createAction?: ReactNode;
  toolbarMeta?: ReactNode;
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
  mobileLayout,
  createAction,
  toolbarMeta,
}: FilterToolbarProps) => {
  const desktopCreateAction = mobileLayout ? null : createAction;
  const actionMeta = mobileLayout && children ? toolbarMeta : null;

  const searchContent = (
    <>
      {search}
      {!actionMeta && toolbarMeta}
    </>
  );

  return (
    <div
      ref={attachFilterToolbar}
      data-list-tile
      className="glass-bar sticky top-(--page-sticky-top) z-20"
    >
      {(search || children || createAction) && (
        <div
          role={ariaLabel ? "group" : undefined}
          aria-label={ariaLabel}
          data-inline-search-bar
          className={cn(
            "flex min-h-[var(--filter-bar-min-height,3rem)] flex-wrap items-center gap-x-4 gap-y-2 py-[var(--filter-bar-padding-y,0.5rem)] transition-colors motion-reduce:transition-none",
            mobileLayout
              ? "gap-x-2 gap-y-0.5"
              : "has-[[data-slot=inline-search]_input:focus-visible]:border-primary",
            LIST_TILE_RULE_CLASS,
            LIST_TILE_INSET_CLASS,
          )}
        >
          <FilterBarContext value>
            {mobileLayout && search ? (
              <div
                data-mobile-search
                className="flex min-h-11 min-w-0 flex-1 flex-wrap items-center gap-2 border-b border-transparent has-[[data-slot=inline-search]_input:focus]:border-primary"
              >
                {searchContent}
              </div>
            ) : (
              searchContent
            )}
            {mobileLayout && createAction}
            {(children || desktopCreateAction) && (
              <div
                data-mobile-actions={mobileLayout || undefined}
                data-toolbar-meta={Boolean(actionMeta)}
                className={cn(
                  "flex min-w-0 flex-wrap items-center empty:hidden",
                  mobileLayout
                    ? "mb-1 w-full justify-center gap-2"
                    : "ml-auto justify-end gap-1",
                )}
              >
                {actionMeta}
                {children}
                {desktopCreateAction}
              </div>
            )}
          </FilterBarContext>
        </div>
      )}
      {footer}
    </div>
  );
};
