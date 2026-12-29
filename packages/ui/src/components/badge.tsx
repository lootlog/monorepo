import type * as React from "react";
import type { LucideIcon } from "lucide-react";
import { ThemedIcon } from "@lootlog/ui/components/themed-icon";
import type { VariantProps } from "class-variance-authority";
import { badgeVariants } from "@lootlog/ui/lib/badge-variants";

import { cn } from "cn";

export interface BadgeProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {
  icon?: LucideIcon;
}

function Badge({
  className,
  variant,
  size,
  icon,
  children,
  ...props
}: BadgeProps) {
  return (
    <div
      data-slot="badge"
      className={cn(
        badgeVariants({ variant, size }),
        icon && "gap-1",
        className,
      )}
      {...props}
    >
      {icon && (
        <ThemedIcon
          icon={icon}
          aria-hidden
          className={cn("shrink-0", size === "sm" ? "size-3.5" : "size-4")}
        />
      )}
      {children}
    </div>
  );
}

export { Badge };
