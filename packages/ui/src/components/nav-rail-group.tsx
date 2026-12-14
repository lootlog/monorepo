import { cn } from "cn";
import type { ComponentProps } from "react";

export function NavRailGroup({ className, ...props }: ComponentProps<"ul">) {
  return (
    <ul
      data-slot="nav-rail-group"
      className={cn(
        "flex flex-col border-b border-sidebar-border last:border-b-0",
        className,
      )}
      {...props}
    />
  );
}
