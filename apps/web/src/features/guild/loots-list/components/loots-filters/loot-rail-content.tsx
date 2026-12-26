import { FilterCount } from "@lootlog/ui/components/filter-count";
import { cn } from "cn";
import { Check, type LucideIcon } from "lucide-react";

type LootRailContentProps = {
  icon: LucideIcon;
  label: string;
  count?: number;
  applied?: boolean;
};

export function LootRailContent({
  icon: Icon,
  label,
  count = 0,
  applied,
}: LootRailContentProps) {
  const quick = applied !== undefined;

  return (
    <>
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
          className="-right-3 ring-sidebar"
        />
        {applied && (
          <Check
            aria-hidden
            className="absolute -left-1 -top-1 size-4 rounded-full bg-sidebar p-0.5 text-primary"
            strokeWidth={3}
          />
        )}
      </span>
      <span className="line-clamp-2 max-w-full whitespace-normal wrap-anywhere">
        {label}
      </span>
    </>
  );
}
