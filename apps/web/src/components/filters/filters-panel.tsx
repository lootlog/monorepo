import { FilterCount } from "@lootlog/ui/components/filter-count";
import { Button } from "@lootlog/ui/components/button";
import { ScrollArea } from "@lootlog/ui/components/scroll-area";
import { cn } from "cn";
import { DrawerClose } from "@lootlog/ui/components/drawer";
import { SlidersHorizontal, X } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { useTranslation } from "react-i18next";

type FiltersPanelProps = {
  title: string;
  activeFilterCount: number;
  onClear?: () => void;
  children: ReactNode;
  titleAs: ComponentType<{ className?: string; children: ReactNode }>;
  hasSheetClose: boolean;
};

export const FiltersPanel = ({
  title,
  activeFilterCount,
  onClear,
  children,
  titleAs: Title,
  hasSheetClose,
}: FiltersPanelProps) => {
  const { t } = useTranslation();

  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <div
        className={cn(
          "flex min-h-[var(--filter-bar-min-height,3rem)] shrink-0 items-center gap-2 border-b border-sidebar-border pl-4",
          hasSheetClose ? "pr-12" : "pr-2",
        )}
      >
        <SlidersHorizontal
          aria-hidden="true"
          className="size-4 shrink-0 text-primary"
        />
        <Title className="min-w-0 text-sm font-semibold">{title}</Title>
        <FilterCount count={activeFilterCount} />
        <div className="ml-auto flex shrink-0 items-center gap-1">
          {onClear && activeFilterCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="text-muted-foreground"
              onClick={onClear}
            >
              {t("common.clear")}
            </Button>
          )}
          {!hasSheetClose && (
            <DrawerClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="focus-visible:ring-inset focus-visible:ring-offset-0"
                  aria-label={t("common.close")}
                />
              }
            >
              <X aria-hidden />
            </DrawerClose>
          )}
        </div>
      </div>
      <ScrollArea orientation="vertical" className="min-h-0 flex-1">
        <div
          data-slot="filter-panel-fields"
          className="flex flex-col pb-[env(safe-area-inset-bottom)]"
        >
          {children}
        </div>
      </ScrollArea>
    </div>
  );
};
