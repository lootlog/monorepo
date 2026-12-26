import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import { Label } from "@lootlog/ui/components/label";
import { cn } from "cn";
import { CircleCheck } from "lucide-react";
import { type CSSProperties, useId } from "react";
import { FILTER_PILL_CLASS } from "@lootlog/ui/lib/filter-pill";

type FilterPillOption = {
  value: string;
  label: string;
  className?: string;
  style?: CSSProperties;
};

type FilterPillsProps = {
  layout?: "wrap" | "two-columns" | "three-columns" | "four-columns";
  label: string;
  options: FilterPillOption[];
  value: string[];
  onValueChange: (value: string[]) => void;
};

export const FilterPills = ({
  layout = "wrap",
  label,
  options,
  value,
  onValueChange,
}: FilterPillsProps) => {
  const labelId = useId();

  return (
    <div className="@container space-y-2">
      <Label id={labelId} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <ToggleGroup
        multiple
        variant="outline"
        size="sm"
        spacing={1.5}
        value={value}
        onValueChange={onValueChange}
        aria-labelledby={labelId}
        className={cn(
          "w-full",
          layout === "wrap" && "flex-wrap",
          layout === "two-columns" && "grid grid-cols-2",
          layout === "three-columns" && "grid grid-cols-[1fr_1.35fr_1fr]",
          layout === "four-columns" &&
            "grid grid-cols-2 @[16rem]:grid-cols-[1fr_1fr_1fr_1.65fr]",
        )}
      >
        {options.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            style={option.style}
            className={cn(
              FILTER_PILL_CLASS,
              "relative cursor-pointer border-transparent bg-foreground/5 hover:bg-foreground/10 focus-visible:ring-ring motion-reduce:transition-none aria-pressed:bg-primary/20 aria-pressed:border-primary aria-pressed:text-primary",
              layout !== "wrap" &&
                "min-w-0 px-1 text-xs @max-[18rem]:gap-0.5 @max-[18rem]:px-0 @max-[18rem]:text-[0.6875rem]",
              option.className,
            )}
          >
            {option.label}
            {value.includes(option.value) && (
              <CircleCheck
                aria-hidden="true"
                className="absolute -top-1 -right-1 size-4 fill-current stroke-sidebar"
                strokeWidth={2.5}
              />
            )}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
};
