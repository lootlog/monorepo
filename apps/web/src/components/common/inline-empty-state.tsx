import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";

export const InlineEmptyState = ({ children }: { children: string }) => (
  <p
    className={cn("py-3 text-sm text-muted-foreground", LIST_TILE_INSET_CLASS)}
  >
    {children}
  </p>
);
