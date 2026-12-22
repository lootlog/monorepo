import type { LucideIcon } from "lucide-react";
import { useInFilterBar } from "@lootlog/ui/components/filter-bar-context";
import { FilterChipTrigger } from "@lootlog/ui/components/filter-chip-trigger";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@lootlog/ui/components/dropdown-menu";
import { cn } from "cn";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectItem,
  SelectContent,
} from "@lootlog/ui/components/select";
import { Label } from "@lootlog/ui/components/label";
import { useId } from "react";

export function EventSelect<T extends string>({
  label,
  defaultValue,
  icon,
  hideLabel,
  className,
  disabled,
  errorId,
  value,
  values,
  onChange,
  describe,
}: {
  label: string;
  icon?: LucideIcon;
  defaultValue?: NoInfer<T>;
  hideLabel?: boolean;
  className?: string;
  disabled?: boolean;
  errorId?: string;
  value: T;
  values: readonly T[];
  onChange: (value: T) => void;
  describe: (value: T) => string;
}) {
  const id = useId();

  const items = values.map((entry) => ({
    value: entry,
    label: describe(entry),
  }));

  if (useInFilterBar()) {
    const selectedLabel = describe(value);

    return (
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <FilterChipTrigger
              icon={icon}
              label={label}
              value={selectedLabel}
              active={value !== defaultValue}
              disabled={disabled}
              aria-label={`${label}: ${selectedLabel}`}
            />
          }
        />
        <DropdownMenuContent align="start">
          <DropdownMenuRadioGroup
            value={value}
            onValueChange={(next) => {
              const selected = items.find((item) => item.value === next);

              if (selected) onChange(selected.value);
            }}
          >
            {items.map((option) => (
              <DropdownMenuRadioItem key={option.value} value={option.value}>
                {option.label}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <div
      className={cn("grid min-w-0 grid-cols-1 content-start gap-2", className)}
    >
      <Label className={hideLabel ? "sr-only" : undefined} htmlFor={id}>
        {label}
      </Label>
      <Select
        disabled={disabled}
        items={items}
        value={value}
        onValueChange={(next) => {
          if (next !== null) onChange(next);
        }}
      >
        <SelectTrigger
          className="w-full"
          id={id}
          aria-invalid={Boolean(errorId)}
          aria-describedby={errorId}
        >
          <SelectValue className="min-w-0 truncate" />
        </SelectTrigger>
        <SelectContent>
          {items.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              <span className="min-w-0 wrap-anywhere whitespace-normal">
                {option.label}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
