import type { ComponentProps, ReactNode } from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { cn } from "cn";

type FilterChipTriggerProps = Omit<
  ComponentProps<typeof Button>,
  "variant" | "size" | "children" | "icon"
> & {
  icon?: LucideIcon;
  media?: ReactNode;
  label?: string;
  value?: ReactNode;
  active?: boolean;
  iconOnly?: boolean;
};

export function FilterChipTrigger({
  icon: Icon,
  media,
  label,
  value,
  active = false,
  iconOnly = false,
  className,
  ...props
}: FilterChipTriggerProps) {
  const compact = iconOnly && Boolean(Icon || media);

  return (
    <Button
      variant="chip"
      size={compact ? "icon-lg" : "lg"}
      data-toolbar-filter
      data-active={active || undefined}
      className={cn("max-w-80 min-w-0", compact && "shrink-0", className)}
      {...props}
    >
      {media ??
        (Icon && (
          <Icon
            className={cn(!active && "text-muted-foreground")}
            aria-hidden="true"
          />
        ))}
      {label && value !== undefined && (
        <span
          data-slot="filter-label"
          className={cn(
            compact && "sr-only",
            "shrink-0 font-normal max-sm:sr-only",
            active ? "text-primary/75" : "text-muted-foreground",
          )}
        >
          {label}
        </span>
      )}
      <span className={cn("min-w-0 max-w-full truncate", compact && "sr-only")}>
        {value ?? label}
      </span>
      <ChevronDown
        data-slot="filter-chevron"
        className={cn(
          "opacity-60",
          compact && "hidden",
          !active && "text-muted-foreground",
        )}
        aria-hidden="true"
      />
    </Button>
  );
}
