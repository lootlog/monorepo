import { ChevronDown } from "lucide-react";
import { cn } from "cn";
import type { EventMap } from "@/lib/api/event-types";

type MapCardTitleProps = {
  map: Pick<EventMap, "mapName" | "mapId">;
  isExpandable: boolean;
  isExpanded: boolean;
  onToggle: () => void;
};

export const MapCardTitle = ({
  map,
  isExpandable,
  isExpanded,
  onToggle,
}: MapCardTitleProps) => {
  return isExpandable ? (
    <button
      type="button"
      onClick={onToggle}
      className="focus-ring flex min-h-6 min-w-0 items-center gap-1.5 text-left"
      aria-expanded={isExpanded}
    >
      <span className="truncate text-sm font-semibold">{map.mapName}</span>
      <span className="shrink-0 font-mono text-xs text-muted-foreground/70">
        #{map.mapId}
      </span>
      <ChevronDown
        className={cn(
          "size-3.5 shrink-0 text-muted-foreground transition-[rotate] duration-200 ease-emphasized motion-reduce:transition-none",
          isExpanded && "rotate-180",
        )}
      />
    </button>
  ) : (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="truncate text-sm font-semibold">{map.mapName}</span>
      <span className="shrink-0 font-mono text-xs text-muted-foreground/70">
        #{map.mapId}
      </span>
    </span>
  );
};
