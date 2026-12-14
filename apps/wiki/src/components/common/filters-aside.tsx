import type { ReactNode } from "react";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { t } from "@/i18n/messages";
import { FiltersHeader } from "./filters-header";

type FiltersAsideProps = {
  count: number;
  children: ReactNode;
};

export function FiltersAside({ count, children }: FiltersAsideProps) {
  return (
    <aside
      aria-label={t("filters.title")}
      className="sticky top-(--page-sticky-top) hidden h-[calc(100dvh-var(--page-sticky-top)-var(--wiki-dock-height,0rem))] flex-col border-l border-sidebar-border md:flex"
    >
      <FiltersHeader count={count} />
      <ScrollArea orientation="vertical" className="min-h-0 flex-1">
        {children}
      </ScrollArea>
    </aside>
  );
}
