import { IconButton } from "@/components/ui/icon-button";
import { TableCell } from "@/components/ui/table";
import { cn } from "cn";
import { ChevronDown, Copy } from "lucide-react";
import type { FC } from "react";

type LogsRowActionsProps = {
  copyLabel: string;
  toggleLabel: string;
  isOpen: boolean;
  onCopy: () => void;
  onToggle: () => void;
};

export const LogsRowActions: FC<LogsRowActionsProps> = ({
  copyLabel,
  toggleLabel,
  isOpen,
  onCopy,
  onToggle,
}) => (
  <TableCell className="ll:w-0">
    <div className="ll:flex ll:items-center ll:justify-end ll:gap-0.5">
      <IconButton
        label={copyLabel}
        onClick={(event) => {
          event.stopPropagation();
          onCopy();
        }}
      >
        <Copy />
      </IconButton>
      <IconButton
        aria-expanded={isOpen}
        label={toggleLabel}
        onClick={(event) => {
          event.stopPropagation();
          onToggle();
        }}
      >
        <ChevronDown
          className={cn(
            "ll:transition-transform ll:duration-200",
            isOpen && "ll:rotate-180",
          )}
        />
      </IconButton>
    </div>
  </TableCell>
);
