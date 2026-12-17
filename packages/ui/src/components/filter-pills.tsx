import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import { Label } from "@lootlog/ui/components/label";
import { cn } from "cn";
import { CircleCheck, type LucideIcon } from "lucide-react";
import { useId } from "react";
import { FILTER_PILL_CLASS } from "@lootlog/ui/lib/filter-pill";

type FilterPillOption = {
  value: string;
  label: string;
  className?: string;
  icon?: LucideIcon;
  iconColor?: string;
};

type FilterPillsProps = {
  label: string;
  options: FilterPillOption[];
  value: string[];
  onValueChange: (value: string[]) => void;
};

export const FilterPills = ({
  label,
  options,
  value,
  onValueChange,
}: FilterPillsProps) => {
  const labelId = useId();

  return (
    <div className="space-y-2">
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
        className="w-full flex-wrap"
      >
        {options.map((option) => (
          <ToggleGroupItem
            key={option.value}
            value={option.value}
            className={cn(
              FILTER_PILL_CLASS,
              "relative aria-pressed:bg-primary/20 aria-pressed:border-primary aria-pressed:text-primary",
              option.icon && "grow",
              option.className,
            )}
          >
            {option.icon && (
              <option.icon
                aria-hidden="true"
                data-icon="inline-start"
                style={{ color: option.iconColor }}
              />
            )}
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
