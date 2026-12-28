import type { ReactNode } from "react";
import { cn } from "cn";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";

type Props = {
  title: ReactNode;
  actions: ReactNode;
  players: ReactNode;
  unassigned?: ReactNode;
  footer: ReactNode;
};

export const LootEntryLayout = ({
  title,
  actions,
  players,
  unassigned,
  footer,
}: Props) => (
  <div className="@container/entry flex flex-1">
    <div
      className={cn(
        "grid w-full grid-cols-[minmax(0,1fr)_auto] grid-rows-[auto_1fr_auto] items-start gap-x-2 gap-y-1 py-2 @max-[23rem]/entry:grid-cols-1 @max-[23rem]/entry:grid-rows-[auto_auto_1fr_auto]",
        "@[46rem]/entry:grid-cols-[minmax(15rem,min(34%,21rem))_minmax(0,1fr)] @[46rem]/entry:grid-rows-[auto_auto_auto] @[46rem]/entry:content-center @[46rem]/entry:gap-x-4 @[46rem]/entry:py-2.5 @max-[27rem]/entry:px-3",
        LIST_TILE_INSET_CLASS,
      )}
    >
      <div className="min-w-0 pt-1.5 @[46rem]/entry:pt-0">{title}</div>
      <div className="@[46rem]/entry:col-start-1 @[46rem]/entry:row-start-3">
        {actions}
      </div>
      <div className="@container col-span-full flex self-center min-w-0 flex-wrap items-center gap-x-4 gap-y-2.5 @[46rem]/entry:col-start-2 @[46rem]/entry:row-span-3 @[46rem]/entry:row-start-1">
        <div className="flex min-w-0 flex-1 basis-48 flex-wrap content-start gap-x-0.75 gap-y-2.5 @[436px]:gap-x-2 @max-[387px]:[zoom:0.9] @max-[349px]:[zoom:0.86] @max-[334px]:gap-x-0.5 @max-[334px]:[zoom:0.78] @max-[295px]:grid @max-[295px]:grid-cols-5 @max-[295px]:justify-items-center @max-[295px]:[zoom:1]">
          {players}
        </div>
        {unassigned}
      </div>
      <div className="col-span-full min-w-0 pt-1 @[46rem]/entry:col-span-1 @[46rem]/entry:col-start-1 @[46rem]/entry:row-start-2 @[46rem]/entry:pt-0">
        {footer}
      </div>
    </div>
  </div>
);
