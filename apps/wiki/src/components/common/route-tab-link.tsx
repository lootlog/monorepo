import { createLink } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { cn } from "cn";

function RouteTabAnchor({ className, ...props }: ComponentProps<"a">) {
  return (
    <a
      {...props}
      className={cn(
        "gap-2 text-sm font-medium text-muted-foreground outline-none transition-colors after:pointer-events-none after:absolute after:inset-x-1 after:inset-y-2 after:rounded-md hover:text-foreground focus-visible:after:ring-2 focus-visible:after:ring-ring aria-[current=page]:text-foreground",
        className,
      )}
    />
  );
}

export const RouteTabLink = createLink(RouteTabAnchor);
