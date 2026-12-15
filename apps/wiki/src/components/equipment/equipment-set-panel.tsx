import { cn } from "cn";
import { EquipmentSetCharacter } from "./equipment-set-character";
import { EquipmentSetDoll } from "./equipment-set-doll";

export function EquipmentSetPanel({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <EquipmentSetCharacter />
      <EquipmentSetDoll className="self-center" />
    </div>
  );
}
