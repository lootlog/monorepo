import { cn } from "cn";
import { WORKSPACE_LIST_ROW_CLASS } from "@lootlog/ui/lib/list-tile";

export const HERO_FACT_CLASS =
  "grid min-w-0 grid-cols-[5.5rem_minmax(0,1fr)] items-baseline gap-x-3 gap-y-0.5 text-xs";

export const HERO_ROW_CLASS = cn(
  WORKSPACE_LIST_ROW_CLASS,
  "grid items-center max-sm:gap-x-2",
);

export const HERO_SIGHTING_ROW_CLASS = cn(
  HERO_ROW_CLASS,
  "grid-cols-[2.25rem_minmax(0,1fr)_auto] gap-y-0",
  "xl:grid-cols-[2.25rem_minmax(0,1fr)_minmax(0,14rem)_6.75rem_auto]",
);
