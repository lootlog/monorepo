import { cn } from "cn";
import type { ComponentProps } from "react";

export function NavRail({ className, ...props }: ComponentProps<"nav">) {
  return (
    <nav
      data-slot="nav-rail"
      className={cn(
        "flex w-20 shrink-0 flex-col overflow-y-auto border-r border-sidebar-border bg-sidebar [scrollbar-width:none]",
        className,
      )}
      {...props}
    />
  );
}
