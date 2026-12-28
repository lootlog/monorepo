import { FilterCount } from "@lootlog/ui/components/filter-count";
import { cn } from "cn";
import { Check, type LucideIcon } from "lucide-react";

type LootRailContentProps = {
  icon: LucideIcon;
  count?: number;
  applied?: boolean;
};

export function LootRailContent({
  icon: Icon,
  count = 0,
  applied,
}: LootRailContentProps) {
  const quick = applied !== undefined;

  return (
    <span
      className={cn(
        "relative grid place-items-center rounded-control motion-safe:transition-transform motion-safe:group-hover/rail:-translate-y-0.5",
        quick ? "size-8 bg-primary/10 text-primary" : "size-5",
        applied && "bg-primary text-primary-foreground",
      )}
    >
      <Icon aria-hidden className="size-5" />
      <FilterCount
        count={count}
        variant="corner"
        className="-right-2 -top-2 ring-sidebar"
      />
      {applied && (
        <Check
          aria-hidden
          className="absolute -left-1 -top-1 size-4 rounded-full bg-sidebar p-0.5 text-primary"
          strokeWidth={3}
        />
      )}
    </span>
  );
}
