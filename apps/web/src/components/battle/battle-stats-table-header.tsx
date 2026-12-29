import { ListGroupHeading } from "@lootlog/ui/components/list-group-heading";
import {
  LIST_BAND_HEADING_CLASS,
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type { ReactNode, Ref } from "react";
import { cn } from "cn";

type BattleStatsTableHeaderProps = {
  id: string;
  title: string;
  actions?: ReactNode;
  toolbar?: ReactNode;
  className?: string;
  ref?: Ref<HTMLDivElement>;
};

export const BattleStatsTableHeader = ({
  id,
  title,
  actions,
  toolbar,
  className,
  ref,
}: BattleStatsTableHeaderProps) => (
  <div ref={ref} className={cn("min-w-0", className)}>
    {toolbar ? (
      <h2 className="sr-only" id={id}>
        {title}
      </h2>
    ) : (
      <ListGroupHeading
        id={id}
        className={LIST_BAND_HEADING_CLASS}
        trailing={
          actions && <div className="flex items-center gap-1">{actions}</div>
        }
      >
        {title}
      </ListGroupHeading>
    )}
    {toolbar && (
      <div
        data-list-tile
        data-inline-search-bar
        className={cn(
          "relative flex min-h-12 items-center gap-2 bg-background py-2 transition-colors has-[input:focus-visible]:border-primary motion-reduce:transition-none",
          LIST_TILE_RULE_CLASS,
          LIST_TILE_INSET_CLASS,
        )}
      >
        {toolbar}
        {actions && <div className="flex items-center gap-1">{actions}</div>}
      </div>
    )}
  </div>
);
