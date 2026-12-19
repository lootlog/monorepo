import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { clamp } from "es-toolkit";

const parseLevel = (raw: string): number | null => {
  const trimmed = raw.trim();

  if (!trimmed) return null;

  const value = Number(trimmed);

  return Number.isFinite(value) ? clamp(Math.trunc(value), 1, 500) : null;
};

type BingoLevelRangeProps = {
  minimum?: number | null;
  maximum?: number | null;
  onMinimumChange: (value: number | null) => void;
  onMaximumChange: (value: number | null) => void;
};

export function BingoLevelRange({
  minimum,
  maximum,
  onMinimumChange,
  onMaximumChange,
}: BingoLevelRangeProps) {
  const { t } = useTranslation();
  const fieldId = useId();

  const fields = [
    { key: "minLvl", value: minimum, onChange: onMinimumChange },
    { key: "maxLvl", value: maximum, onChange: onMaximumChange },
  ] as const;

  return (
    <div className="grid grid-cols-2 gap-3">
      {fields.map(({ key, value, onChange }) => (
        <div key={key} className="space-y-1.5">
          <Label htmlFor={`${fieldId}-${key}`}>
            {t(`bingo.tileEditor.${key}`)}
          </Label>
          <Input
            id={`${fieldId}-${key}`}
            type="number"
            min={1}
            max={500}
            value={value ?? ""}
            onChange={(event) => onChange(parseLevel(event.target.value))}
          />
        </div>
      ))}
    </div>
  );
}
