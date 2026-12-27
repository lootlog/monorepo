import { DENSE_TEXT_CLASS } from "@lootlog/ui/lib/typography";
import { Button } from "@lootlog/ui/components/button";
import { cn } from "cn";
import { ChevronDown, ChevronRight } from "lucide-react";
import type { FC, ReactNode } from "react";

export type BattleStatsExpandButtonProps = {
  children: ReactNode;
  className?: string;
  label?: string;
  dense?: boolean;
  expanded: boolean;
  onToggle: () => void;
};

export const BattleStatsExpandButton: FC<BattleStatsExpandButtonProps> = ({
  children,
  className,
  label,
  dense = false,
  expanded,
  onToggle,
}) => {
  const Chevron = expanded ? ChevronDown : ChevronRight;

  return (
    <Button
      aria-label={label}
      aria-expanded={expanded}
      onClick={onToggle}
      className={cn(
        "gap-1 rounded-sm px-1 tabular-nums",
        DENSE_TEXT_CLASS,
        dense &&
          "underline decoration-muted-foreground/60 decoration-dotted underline-offset-4",
        expanded && "bg-secondary",
        className,
      )}
      variant="ghost"
      size="sm"
    >
      {children}
      {!dense && (
        <Chevron
          className="size-3.5 shrink-0 text-muted-foreground"
          aria-hidden
        />
      )}
    </Button>
  );
};
