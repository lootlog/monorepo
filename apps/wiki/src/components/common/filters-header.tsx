import { SlidersHorizontal } from "lucide-react";
import { FilterCount } from "@lootlog/ui/components/filter-count";
import type { ReactNode } from "react";
import { cn } from "cn";
import { t } from "@/i18n/messages";

type FiltersHeaderProps = {
  count: number;
  renderTitle?: (title: string) => ReactNode;
  action?: ReactNode;
  className?: string;
};

const renderDefaultTitle = (title: string) => (
  <h2 className="text-sm font-semibold text-foreground">{title}</h2>
);

export function FiltersHeader({
  count,
  renderTitle = renderDefaultTitle,
  action,
  className,
}: FiltersHeaderProps) {
  return (
    <div
      className={cn(
        "box-content flex h-12 shrink-0 items-center gap-2 border-b border-sidebar-border px-4",
        className,
      )}
    >
      <SlidersHorizontal
        aria-hidden="true"
        className="size-4 shrink-0 text-primary"
      />
      {renderTitle(t("filters.title"))}
      {count > 0 ? (
        <span aria-label={t("filters.activeCount", { count })} className="flex">
          <FilterCount count={count} />
        </span>
      ) : null}
      {action ? (
        <div className="ml-auto flex items-center">{action}</div>
      ) : null}
    </div>
  );
}
