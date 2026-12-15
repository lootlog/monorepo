import { cn } from "cn";
import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@lootlog/ui/components/collapsible";

type CardFooterDisclosureProps = {
  title: string;
  className?: string;
  children: ReactNode;
};

export function CardFooterDisclosure({
  title,
  className,
  children,
}: CardFooterDisclosureProps) {
  return (
    <Collapsible
      className={cn("border-t border-border px-4 py-1.5", className)}
    >
      <CollapsibleTrigger className="group/disclosure flex h-9 items-center gap-2 rounded-md px-1 text-left text-sm font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <ChevronDown
          aria-hidden="true"
          className="size-4 shrink-0 -rotate-90 text-muted-foreground transition-[rotate] duration-200 ease-out group-data-panel-open/disclosure:rotate-0 motion-reduce:transition-none"
        />
        {title}
      </CollapsibleTrigger>
      <CollapsibleContent animated>
        <div className="flex flex-col gap-2 px-1 pt-1 pb-2 text-sm text-muted-foreground">
          {children}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
