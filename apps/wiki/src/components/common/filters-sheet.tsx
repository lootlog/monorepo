import { SlidersHorizontal } from "lucide-react";
import { FilterCount } from "@lootlog/ui/components/filter-count";
import { type ReactNode, useState } from "react";
import { Button } from "@lootlog/ui/components/button";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetFooter,
  SheetTitle,
  SheetTrigger,
} from "@lootlog/ui/components/sheet";
import { t } from "@/i18n/messages";
import { FiltersHeader } from "./filters-header";

type FiltersSheetProps = {
  count: number;
  children: ReactNode;
};

export function FiltersSheet({ count, children }: FiltersSheetProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Sheet open={isOpen} onOpenChange={setIsOpen}>
      <SheetTrigger
        render={<Button variant="outline" size="sm" className="md:hidden" />}
      >
        <SlidersHorizontal aria-hidden="true" />
        {t("filters.title")}
        <FilterCount count={count} />
      </SheetTrigger>
      <SheetContent
        side="right"
        className="w-[min(400px,calc(100vw-12px))] gap-0 bg-sidebar p-0 sm:max-w-[400px]"
      >
        <FiltersHeader
          count={count}
          className="pr-12"
          renderTitle={(title) => (
            <SheetTitle className="text-sm">{title}</SheetTitle>
          )}
        />
        <ScrollArea orientation="vertical" className="min-h-0 flex-1">
          {children}
        </ScrollArea>
        <SheetFooter className="mt-0 border-t border-sidebar-border p-3">
          <Button
            type="button"
            size="lg"
            className="w-full"
            onClick={() => setIsOpen(false)}
          >
            {t("filters.showResults")}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
