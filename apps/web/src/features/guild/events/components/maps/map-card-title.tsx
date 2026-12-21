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
  const title = (
    <>
      <span className="wrap-anywhere text-sm font-medium">{map.mapName}</span>
      <span className="shrink-0 tabular-nums text-xs text-muted-foreground">
        #{map.mapId}
      </span>
    </>
  );

  return isExpandable ? (
    <button
      type="button"
      onClick={onToggle}
      className="focus-ring flex cursor-pointer min-h-6 min-w-0 items-center gap-1.5 text-left"
      aria-expanded={isExpanded}
    >
      {title}
      <ChevronDown
        className={cn(
          "size-3.5 shrink-0 text-muted-foreground transition-[rotate] duration-200 ease-emphasized motion-reduce:transition-none",
          isExpanded && "rotate-180",
        )}
      />
    </button>
  ) : (
    <span className="flex min-w-0 items-center gap-1.5">{title}</span>
  );
};
