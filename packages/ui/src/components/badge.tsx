import * as React from "react";
import type { VariantProps } from "class-variance-authority";
import { badgeVariants } from "@lootlog/ui/lib/badge-variants";

import { cn } from "cn";

export interface BadgeProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, size, ...props }: BadgeProps) {
  return (
    <div
      data-slot="badge"
      className={cn(badgeVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Badge };
