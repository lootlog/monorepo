import { CollapsibleContent } from "@lootlog/ui/components/collapsible";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import type { ReactNode } from "react";

export function HeroRowDetails({ children }: { children: ReactNode }) {
  return (
    <CollapsibleContent>
      <div className={cn("pb-3", LIST_TILE_INSET_CLASS)}>
        <div className="ml-11 min-w-0 border-t border-sidebar-border pt-2 sm:ml-12">
          {children}
        </div>
      </div>
    </CollapsibleContent>
  );
}
