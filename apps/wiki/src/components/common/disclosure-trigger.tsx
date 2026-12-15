import type { ReactNode } from "react";
import { cn } from "cn";
import { ChevronDown } from "lucide-react";
import { CollapsibleTrigger } from "@lootlog/ui/components/collapsible";

export function DisclosureTrigger({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <CollapsibleTrigger
      className={cn(
        "group/disclosure -mx-1 flex h-9 w-fit items-center gap-2 rounded-md px-1 text-left text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <ChevronDown
        aria-hidden="true"
        className="size-4 shrink-0 -rotate-90 text-muted-foreground transition-[rotate] duration-200 ease-out group-data-panel-open/disclosure:rotate-0 motion-reduce:transition-none"
      />
      {children}
    </CollapsibleTrigger>
  );
}
