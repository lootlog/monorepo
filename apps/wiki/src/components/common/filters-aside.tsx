import type { ReactNode } from "react";
import { PanelRightClose, SlidersHorizontal } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { FilterCount } from "@lootlog/ui/components/filter-count";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { cn } from "cn";
import { t } from "@/i18n/messages";
import {
  setFiltersPanelOpen,
  useIsFiltersPanelOpen,
} from "@/lib/filters-panel-open";
import { FiltersHeader } from "./filters-header";
import { Hint } from "./hint";

type FiltersAsideProps = {
  count: number;
  children: ReactNode;
};

export function FiltersAside({ count, children }: FiltersAsideProps) {
  const isOpen = useIsFiltersPanelOpen();

  const expandLabel =
    count > 0
      ? `${t("filters.expand")}. ${t("filters.activeCount", { count })}`
      : t("filters.expand");

  return (
    <aside
      aria-label={t("filters.title")}
      className={cn(
        "sticky top-(--page-sticky-top) hidden h-[calc(100dvh-var(--page-sticky-top)-var(--wiki-dock-height,0rem))] flex-col border-l border-sidebar-border bg-sidebar md:flex",
        isOpen ? "w-[340px]" : "w-14",
      )}
    >
      {isOpen ? (
        <>
          <FiltersHeader
            count={count}
            className="pr-2"
            action={
              <Hint label={t("filters.collapse")}>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("filters.collapse")}
                  aria-expanded
                  onClick={() => setFiltersPanelOpen(false)}
                  className="text-muted-foreground"
                >
                  <PanelRightClose aria-hidden="true" />
                </Button>
              </Hint>
            }
          />
          <ScrollArea orientation="vertical" className="min-h-0 flex-1">
            {children}
          </ScrollArea>
        </>
      ) : (
        <div className="box-content flex h-12 shrink-0 items-center justify-center border-b border-sidebar-border">
          <Hint label={expandLabel}>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={expandLabel}
              aria-expanded={false}
              onClick={() => setFiltersPanelOpen(true)}
              className="relative"
            >
              <SlidersHorizontal aria-hidden="true" />
              <FilterCount count={count} variant="corner" />
            </Button>
          </Hint>
        </div>
      )}
    </aside>
  );
}
