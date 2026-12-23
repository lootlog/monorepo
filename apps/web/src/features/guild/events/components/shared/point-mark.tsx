import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import type { LucideIcon } from "lucide-react";

type PointMarkProps = { icon: LucideIcon; label: string };

export const PointMark = ({ icon: Icon, label }: PointMarkProps) => (
  <Tooltip>
    <TooltipTrigger
      render={
        <span
          className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-signal-timer focus-ring"
          tabIndex={0}
          aria-label={label}
        >
          <Icon className="size-3.5" />
        </span>
      }
    />
    <TooltipContent>
      <p>{label}</p>
    </TooltipContent>
  </Tooltip>
);
