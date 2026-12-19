import { createLink } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { cn } from "cn";

function SetSectionAnchor({ className, ...props }: ComponentProps<"a">) {
  return (
    <a
      {...props}
      className={cn(
        "group/section flex rounded-md px-3 py-2 text-left text-muted-foreground focus-ring-inset transition-colors hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:text-foreground aria-disabled:pointer-events-none aria-disabled:opacity-50 motion-reduce:transition-none",
        className,
      )}
    />
  );
}

export const SetSectionLink = createLink(SetSectionAnchor);
