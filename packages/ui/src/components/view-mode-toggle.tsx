import { cn } from "cn";
import { Grid2X2, List } from "lucide-react";
import { AnimatedToggleGroup } from "@lootlog/ui/components/animated-toggle-group";

export type ViewMode = "list" | "grid";

type ViewModeToggleProps = {
  value: ViewMode;
  onChange: (value: ViewMode) => void;
  listLabel: string;
  gridLabel: string;
  size?: "sm" | "default" | "lg";
  className?: string;
};

export function ViewModeToggle({
  value,
  onChange,
  listLabel,
  gridLabel,
  size = "lg",
  className,
}: ViewModeToggleProps) {
  return (
    <AnimatedToggleGroup
      value={value}
      onValueChange={onChange}
      label={`${listLabel} / ${gridLabel}`}
      size={size}
      className={cn("aspect-[2/1] w-auto shrink-0", className)}
      options={[
        { value: "list", label: listLabel, icon: List },
        { value: "grid", label: gridLabel, icon: Grid2X2 },
      ]}
    />
  );
}
