import { cn } from "cn";
import { WORKSPACE_LIST_ROW_CLASS } from "@lootlog/ui/lib/list-tile";

export const HERO_SIGHTING_ROW_CLASS = cn(
  WORKSPACE_LIST_ROW_CLASS,
  "grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-y-2",
  "xl:grid-cols-[2.25rem_minmax(0,1fr)_minmax(0,14rem)_7.5rem_auto]",
);
