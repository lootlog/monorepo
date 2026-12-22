import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import { cn } from "cn";
import type { ReactNode } from "react";

type DetailBarProps = {
  meta: ReactNode;
  actions?: ReactNode;
  inlineActions?: boolean;
};

export const DetailBar = ({
  meta,
  actions,
  inlineActions = false,
}: DetailBarProps) => (
  <div
    data-list-tile
    className={cn(
      "@container/detail-bar relative flex gap-x-4 gap-y-px overflow-clip",
      !inlineActions && "flex-wrap",
      LIST_TILE_RULE_CLASS,
      LIST_TILE_INSET_CLASS,
    )}
  >
    <div className="flex min-h-12 min-w-0 flex-auto flex-wrap items-center gap-x-4 gap-y-1 py-2">
      {meta}
    </div>
    {actions && (
      <div
        data-mobile-actions={inlineActions ? undefined : ""}
        className={cn(
          "relative flex items-center gap-2 py-2",
          inlineActions
            ? "shrink-0"
            : "max-w-full max-md:w-full flex-wrap justify-center @max-[26rem]/detail-bar:has-[>:nth-child(4_of_button,[data-slot=skeleton])]:grid @max-[26rem]/detail-bar:grid-cols-2 @max-[36rem]/detail-bar:w-full before:pointer-events-none before:absolute before:-top-px before:left-[-100vw] before:h-px before:w-[200vw] before:bg-border",
        )}
      >
        {actions}
      </div>
    )}
  </div>
);
