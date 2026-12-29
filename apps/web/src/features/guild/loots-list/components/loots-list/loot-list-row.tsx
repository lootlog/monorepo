import { cn } from "cn";
import type { Loot } from "@/lib/loots/loot-types";
import {
  LOOTS_GRID_CELL_CLASS,
  LOOTS_GRID_CLASS,
} from "../../loots-list-layout";
import { LootsListItem } from "./loots-list-item";

type Props = {
  loots: readonly Loot[];
  index: number;
  measureElement: (element: HTMLDivElement | null) => void;
  minHeight: number;
  columns: number;
  arrivedLootIds: ReadonlySet<Loot["id"]>;
  showWorld: boolean;
};

export const LootListRow = ({
  loots,
  index,
  measureElement,
  minHeight,
  columns,
  arrivedLootIds,
  showWorld,
}: Props) => (
  <div
    data-index={index}
    ref={measureElement}
    className={cn("grid", columns > 1 && LOOTS_GRID_CLASS)}
    style={{ minHeight }}
  >
    {loots.map((loot, column) => (
      <div
        key={loot.id}
        className={cn(
          columns > 1 && LOOTS_GRID_CELL_CLASS,
          arrivedLootIds.has(loot.id) &&
            "animate-arrival motion-reduce:animate-none",
        )}
      >
        <LootsListItem
          loot={loot}
          position={index * columns + column}
          showWorld={showWorld}
        />
      </div>
    ))}
  </div>
);
