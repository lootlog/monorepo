import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import { cn } from "cn";
import { useInFilterBar } from "@lootlog/ui/components/filter-bar-context";
import type { LucideIcon } from "lucide-react";

type AnimatedToggleGroupProps<Value extends string> = {
  label: string;
  value: Value;
  onValueChange: (value: Value) => void;
  options: readonly {
    value: Value;
    label: string;
    disabled?: boolean;
    icon?: LucideIcon;
  }[];
  className?: string;
  static?: boolean;
  size?: "xs" | "sm" | "default" | "lg";
};

export function AnimatedToggleGroup<Value extends string>({
  label,
  value,
  onValueChange,
  options,
  static: isStatic = false,
  size = "default",
  className,
}: AnimatedToggleGroupProps<Value>) {
  const selectedIndex = options.findIndex((option) => option.value === value);
  const inFilterBar = useInFilterBar();

  return (
    <ToggleGroup
      aria-label={label}
      value={[value]}
      onValueChange={(values) => {
        const option = options.find((item) => item.value === values[0]);

        if (option && !option.disabled) onValueChange(option.value);
      }}
      spacing={0}
      className={cn(
        "relative isolate grid max-w-full rounded-control",
        !inFilterBar && "bg-muted/50",
        {
          xs: "h-7",
          sm: "h-8",
          default: "h-9",
          lg: "h-10",
        }[size],
        className,
      )}
      style={{
        gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))`,
      }}
    >
      {selectedIndex >= 0 && (
        <span
          data-slot="toggle-group-indicator"
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-0 left-0 -z-10",
            "rounded-control bg-primary/15",
            !isStatic &&
              "transition-transform duration-150 ease-emphasized motion-reduce:transition-none",
          )}
          style={{
            width: `${100 / options.length}%`,
            transform: `translateX(${selectedIndex * 100}%)`,
          }}
        />
      )}
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          disabled={option.disabled}
          aria-label={option.label}
          title={option.icon ? option.label : undefined}
          className={cn(
            "h-full min-w-0 cursor-pointer rounded-control bg-transparent px-3 font-medium text-muted-foreground focus-ring-inset transition-[color,scale] duration-150 ease-emphasized hover:bg-transparent hover:text-foreground disabled:cursor-default aria-pressed:bg-transparent aria-pressed:text-primary data-[state=on]:bg-transparent motion-reduce:transition-none",
            size === "xs" && "text-xs font-semibold",
            !isStatic && "active:scale-[0.96] motion-reduce:active:scale-100",
          )}
        >
          {option.icon ? <option.icon className="size-4" /> : option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
