import type { SortDirection } from "@tanstack/react-table";
import { cn } from "cn";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { ReactNode } from "react";

type SortableColumn = {
  getIsSorted: () => false | SortDirection;
  toggleSorting: (desc?: boolean) => void;
};

type SortableColumnHeaderProps = {
  column: SortableColumn;
  children: ReactNode;
  align?: "start" | "center" | "end";
  showUnsortedIcon?: boolean;
  className?: string;
};

const JUSTIFY_BY_ALIGN = {
  start: "-ml-1.5 justify-start text-left",
  center: "mx-auto justify-center text-center",
  end: "ml-auto -mr-1.5 justify-end text-right",
} as const;

export const SortableColumnHeader = ({
  column,
  children,
  align = "center",
  showUnsortedIcon = true,
  className,
}: SortableColumnHeaderProps) => {
  const sortDirection = column.getIsSorted();

  const handleClick = () => {
    column.toggleSorting(sortDirection ? sortDirection === "asc" : undefined);
  };

  let icon: ReactNode = null;

  if (sortDirection === "asc") {
    icon = <ArrowUp className="size-3 shrink-0" aria-hidden />;
  } else if (sortDirection === "desc") {
    icon = <ArrowDown className="size-3 shrink-0" aria-hidden />;
  } else if (showUnsortedIcon) {
    icon = <ArrowUpDown className="size-3 shrink-0 opacity-50" aria-hidden />;
  }

  return (
    <button
      type="button"
      className={cn(
        "relative flex min-h-6 min-w-6 w-fit cursor-pointer px-1.5 before:absolute before:inset-x-0 before:-inset-y-1 select-none items-center gap-1 rounded-sm focus-ring transition-colors hover:text-foreground",
        sortDirection && "text-foreground",
        JUSTIFY_BY_ALIGN[align],
        className,
      )}
      onClick={handleClick}
    >
      {children}
      {icon}
    </button>
  );
};
