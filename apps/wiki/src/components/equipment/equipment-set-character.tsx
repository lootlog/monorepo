import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { cn } from "cn";
import { useEquipmentSet } from "@/contexts/equipment-set-context";
import { t } from "@/i18n/messages";
import { isProfession } from "@lootlog/domain/equipment-set";
import { PROFESSION_SHORTNAMES } from "@lootlog/domain/profession";
import { CharacterLevelInput } from "./character-level-input";

const ANY_PROFESSION = "any";

const professionOptions = [
  { value: ANY_PROFESSION, label: t("equipment.anyProfession") },
  ...PROFESSION_SHORTNAMES.map((value) => ({
    value,
    label: t(`filters.professions.${value}`),
  })),
];

export function EquipmentSetCharacter({ className }: { className?: string }) {
  const { set, setCharacter } = useEquipmentSet();

  return (
    <div className={cn("grid grid-cols-[minmax(0,1fr)_4rem] gap-2", className)}>
      <Select
        value={set.profession ?? ANY_PROFESSION}
        onValueChange={(value) =>
          setCharacter({
            profession: value && isProfession(value) ? value : null,
            level: set.level,
          })
        }
        items={professionOptions}
      >
        <SelectTrigger
          size="sm"
          className="w-full"
          aria-label={t("equipment.profession")}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {professionOptions.map(({ value, label }) => (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <CharacterLevelInput size="sm" aria-label={t("equipment.level")} />
    </div>
  );
}
