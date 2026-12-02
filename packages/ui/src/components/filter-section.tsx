import { ChevronDown, type LucideIcon } from "lucide-react";
import type { ReactNode, Ref } from "react";
import { Button } from "./button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "./collapsible";
import { FilterCount } from "./filter-count";

type FilterSectionProps = {
  title: string;
  count: number;
  clearLabel: string;
  clearSectionLabel: string;
  onClear: () => void;
  icon?: LucideIcon;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  triggerRef?: Ref<HTMLButtonElement>;
  children: ReactNode;
};

export function FilterSection({
  title,
  count,
  clearLabel,
  clearSectionLabel,
  onClear,
  icon: Icon,
  open,
  defaultOpen,
  onOpenChange,
  triggerRef,
  children,
}: FilterSectionProps) {
  return (
    <Collapsible
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      render={<section aria-label={title} />}
      className="border-b border-sidebar-border"
    >
      <div className="flex h-11 items-center gap-1 pr-2 pl-4">
        <CollapsibleTrigger
          ref={triggerRef}
          className="group/section flex h-full min-w-0 flex-1 cursor-pointer scroll-mt-2 items-center gap-2 rounded-md text-left text-sm font-medium outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          {Icon ? (
            <Icon
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
          ) : null}
          <span className="min-w-0 truncate">{title}</span>
          <FilterCount count={count} />
          <ChevronDown
            aria-hidden="true"
            className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[panel-open]/section:rotate-180 motion-reduce:transition-none"
          />
        </CollapsibleTrigger>
        {count > 0 ? (
          <Button
            variant="ghost"
            size="xs"
            className="text-muted-foreground"
            aria-label={clearSectionLabel}
            onClick={onClear}
          >
            {clearLabel}
          </Button>
        ) : null}
      </div>
      <CollapsibleContent animated>
        <div className="space-y-4 px-4 pt-1 pb-5">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}
