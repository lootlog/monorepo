import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { cn } from "cn";
import type { FC } from "react";

export type BattleStatLabelProps = {
  className?: string;
  description: string;
  label: string;
};

export const BattleStatLabel: FC<BattleStatLabelProps> = ({
  className,
  description,
  label,
}) => (
  <Tooltip>
    <TooltipTrigger
      render={
        <button
          type="button"
          className={cn(
            "cursor-help rounded-xs text-left decoration-dotted underline-offset-2 hover:underline focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            className,
          )}
        >
          {label}
        </button>
      }
    />
    <TooltipContent side="right" className="max-w-72 text-pretty">
      {description}
    </TooltipContent>
  </Tooltip>
);
