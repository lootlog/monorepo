import type { ReactNode } from "react";
import { CollapsibleTrigger } from "@lootlog/ui/components/collapsible";
import { ChevronDown } from "lucide-react";

export const HeroRunDetailsTrigger = ({
  label,
  heroName,
}: {
  label: ReactNode;
  heroName: string;
}) => (
  <CollapsibleTrigger className="group/maps -mx-1.5 px-1.5 flex min-h-7 cursor-pointer items-center gap-1.5 self-start rounded-sm text-muted-foreground focus-ring hover:text-foreground">
    <ChevronDown
      aria-hidden
      className="size-3.5 shrink-0 group-data-panel-open/maps:rotate-180"
    />
    {label}
    <span className="sr-only">{heroName}</span>
  </CollapsibleTrigger>
);
