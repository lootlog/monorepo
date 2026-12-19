import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@lootlog/ui/components/popover";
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
  <Popover>
    <PopoverTrigger
      openOnHover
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
    <PopoverContent
      side="bottom"
      align="start"
      collisionPadding={8}
      className="w-auto max-w-72 px-3 py-1.5 text-xs text-pretty"
    >
      {description}
    </PopoverContent>
  </Popover>
);
