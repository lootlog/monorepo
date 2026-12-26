import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import type { ReactNode } from "react";
import { Button } from "@lootlog/ui/components/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { useTranslation } from "react-i18next";

type TablePaginationFooterProps = {
  totalLabel: ReactNode;
  isEmpty?: boolean;
  hasPrev: boolean;
  hasNext: boolean;
  onPreviousPage: () => void;
  onNextPage: () => void;
};

export const TablePaginationFooter = ({
  totalLabel,
  isEmpty = false,
  hasPrev,
  hasNext,
  onPreviousPage,
  onNextPage,
}: TablePaginationFooterProps) => {
  const { t } = useTranslation();

  if (isEmpty && !hasPrev && !hasNext) return null;

  return (
    <div
      data-slot="results-pagination"
      className={cn(
        "box-content flex h-14 shrink-0 items-center justify-between border-t border-sidebar-border",
        LIST_TILE_INSET_CLASS,
      )}
    >
      <div className="text-sm text-muted-foreground whitespace-nowrap">
        {totalLabel}
      </div>
      <nav aria-label={t("common.pagination.label")}>
        <ul className="flex flex-row items-center gap-1">
          <li>
            <Button
              variant="ghost"
              className="group/page gap-1 px-2.5"
              aria-label={t("common.pagination.previousPage")}
              disabled={!hasPrev}
              onClick={onPreviousPage}
            >
              <ChevronLeft
                aria-hidden="true"
                className="transition-[translate] duration-150 ease-emphasized group-hover/page:-translate-x-0.5 motion-reduce:transition-none"
              />
              <span className="hidden sm:block">
                {t("common.pagination.previous")}
              </span>
            </Button>
          </li>
          <li>
            <Button
              variant="ghost"
              className="group/page gap-1 px-2.5"
              aria-label={t("common.pagination.nextPage")}
              disabled={!hasNext}
              onClick={onNextPage}
            >
              <span className="hidden sm:block">
                {t("common.pagination.next")}
              </span>
              <ChevronRight
                aria-hidden="true"
                className="transition-[translate] duration-150 ease-emphasized group-hover/page:translate-x-0.5 motion-reduce:transition-none"
              />
            </Button>
          </li>
        </ul>
      </nav>
    </div>
  );
};
