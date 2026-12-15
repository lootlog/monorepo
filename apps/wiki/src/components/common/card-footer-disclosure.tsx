import { cn } from "cn";
import type { ReactNode } from "react";
import {
  Collapsible,
  CollapsibleContent,
} from "@lootlog/ui/components/collapsible";
import { DisclosureTrigger } from "./disclosure-trigger";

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
      <DisclosureTrigger>{title}</DisclosureTrigger>
      <CollapsibleContent animated>
        <div className="flex flex-col gap-2 pt-1 pb-2 text-sm text-muted-foreground">
          {children}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
