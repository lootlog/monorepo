import type { Ref } from "react";
import { PopoverTrigger } from "@lootlog/ui/components/popover";
import { Button } from "@lootlog/ui/components/button";
import { LootRailContent } from "./loot-rail-content";
import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import { LootFiltersIconTooltip } from "./loot-filters-icon-tooltip";
import {
  QUICK_FILTER_COLORS,
  type QuickFilterColor,
} from "./quick-filter-colors";

type LootRailActionProps = {
  ref?: Ref<HTMLButtonElement>;
  icon: LucideIcon;
  label: string;
  name?: string;
  detail?: string;
  count?: number;
  applied?: boolean;
  color?: QuickFilterColor;
  onClick?: () => void;
};

export function LootRailAction({
  ref,
  icon: Icon,
  label,
  name = label,
  detail,
  count = 0,
  applied,
  color = "default",
  onClick,
}: LootRailActionProps) {
  const quick = applied !== undefined;
  const active = applied || count > 0;

  const trigger = (
    <Button
      ref={ref}
      variant="ghost"
      size="icon"
      aria-label={detail && !quick ? `${name}. ${detail}` : name}
      aria-pressed={applied}
      onClick={onClick}
      className={cn(
        "group/rail data-popup-open:bg-primary/10 data-popup-open:text-primary relative h-10 w-full shrink-0 focus-ring-inset",
        QUICK_FILTER_COLORS[color],
        active
          ? "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary"
          : "text-muted-foreground hover:text-foreground",
      )}
    >
      <LootRailContent icon={Icon} count={count} applied={applied} />
    </Button>
  );

  return (
    <LootFiltersIconTooltip
      label={name}
      detail={detail}
      trigger={onClick ? trigger : <PopoverTrigger render={trigger} />}
    />
  );
}
