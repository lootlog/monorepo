import type { ComponentProps } from "react";
import { cn } from "cn";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";

type SectionCardContentProps = ComponentProps<"div"> & {
  variant?: "default" | "band";
};

export const SectionCardContent = ({
  variant = "default",
  className,
  ...props
}: SectionCardContentProps) => (
  <div
    className={cn(
      "min-w-0",
      variant === "band" ? cn("py-4", LIST_TILE_INSET_CLASS) : "p-3",
      className,
    )}
    {...props}
  />
);
