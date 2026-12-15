import { createLink } from "@tanstack/react-router";
import type { ComponentProps } from "react";
import { cn } from "cn";

function SetSectionAnchor({ className, ...props }: ComponentProps<"a">) {
  return (
    <a
      {...props}
      className={cn(
        "group/section flex rounded-md px-3 py-2 text-left text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset aria-[current=page]:bg-accent aria-[current=page]:text-foreground aria-disabled:pointer-events-none aria-disabled:opacity-50 motion-reduce:transition-none",
        className,
      )}
    />
  );
}

export const SetSectionLink = createLink(SetSectionAnchor);
