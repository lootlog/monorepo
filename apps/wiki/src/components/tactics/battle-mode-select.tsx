import { useId } from "react";
import { Swords } from "lucide-react";
import { BATTLE_MODES } from "@lootlog/domain/battle-tactics";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { t } from "@/i18n/messages";

export function BattleModeSelect() {
  const labelId = useId();
  const { set, changeTactics } = useEquipmentSet();

  const items = BATTLE_MODES.map((mode) => ({
    value: mode,
    label: t(`battleModes.options.${mode}.title`),
  }));

  return (
    <Select
      value={set.tactics.mode}
      onValueChange={(next) => {
        const mode = BATTLE_MODES.find((option) => option === next);

        if (mode !== undefined)
          changeTactics((tactics) => ({ ...tactics, mode }));
      }}
      items={items}
    >
      <SelectTrigger size="sm" aria-labelledby={labelId} className="w-full">
        <span className="flex min-w-0 items-center gap-2">
          <Swords aria-hidden="true" />
          <span id={labelId}>{t("battleModes.title")}</span>
          <span className="min-w-0 truncate font-normal text-muted-foreground">
            <SelectValue />
          </span>
        </span>
      </SelectTrigger>
      <SelectContent>
        {items.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
