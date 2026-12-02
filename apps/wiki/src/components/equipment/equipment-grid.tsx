import type { ReactNode } from "react";
import { cn } from "cn";
import {
  EQUIPMENT_SLOTS,
  type EquipmentSlot,
  type EquipmentSlotId,
} from "@lootlog/domain/equipment-slots";

type EquipmentGridProps = {
  renderSlot: (slot: EquipmentSlot) => ReactNode;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const SLOT_POSITIONS: Record<EquipmentSlotId, string> = {
  blessing: "col-start-1 row-start-1",
  helmet: "col-start-2 row-start-1",
  ring: "col-start-1 row-start-2",
  necklace: "col-start-2 row-start-2",
  gloves: "col-start-3 row-start-2",
  weapon: "col-start-1 row-start-3",
  armor: "col-start-2 row-start-3",
  secondary: "col-start-3 row-start-3",
  boots: "col-start-2 row-start-4",
};

const GRID = {
  sm: "grid-cols-[repeat(3,2.75rem)] grid-rows-[repeat(4,2.75rem)] gap-1.5",
  md: "grid-cols-[repeat(3,3.25rem)] grid-rows-[repeat(4,3.25rem)] gap-2",
  lg: "grid-cols-[repeat(3,6.25rem)] grid-rows-[repeat(4,5.5rem)] gap-2",
} as const;

export function EquipmentGrid({
  renderSlot,
  size = "md",
  className,
}: EquipmentGridProps) {
  return (
    <div className={cn("grid w-fit", GRID[size], className)}>
      {EQUIPMENT_SLOTS.map((slot) => (
        <div key={slot.id} className={cn("size-full", SLOT_POSITIONS[slot.id])}>
          {renderSlot(slot)}
        </div>
      ))}
    </div>
  );
}
