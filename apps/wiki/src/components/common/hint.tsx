import type { ComponentProps, ReactNode } from "react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";

type HintTarget = Exclude<
  ComponentProps<typeof TooltipTrigger>["render"],
  undefined | ((...args: never[]) => ReactNode)
>;

type HintProps = {
  label: ReactNode;
  children: HintTarget;
  className?: string;
};

export function Hint({ label, children, className }: HintProps) {
  if (!label) return children;

  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent className={className}>{label}</TooltipContent>
    </Tooltip>
  );
}
