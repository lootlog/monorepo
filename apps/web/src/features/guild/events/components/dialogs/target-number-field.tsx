import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "@lootlog/ui/components/input";
import { Label } from "@lootlog/ui/components/label";
import type { TargetPolicy } from "../../utils/target-policy";

export type TargetNumberKey =
  | "lateToleranceMinutes"
  | "patrolFreshMinutes"
  | "minCharacterLevel"
  | "maxCharacterLevel"
  | "pointsMultiplier"
  | "firstSpawnPoints";

type TargetNumberFieldProps = {
  field: TargetNumberKey;
  value: TargetPolicy;
  onChange: (value: TargetPolicy) => void;
};

const minimum = (field: TargetNumberKey, value: TargetPolicy) => {
  if (field === "maxCharacterLevel")
    return Number(value.minCharacterLevel) || 1;

  return field === "minCharacterLevel" || field === "patrolFreshMinutes"
    ? 1
    : 0;
};

export function TargetNumberField({
  field,
  value,
  onChange,
}: TargetNumberFieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const scoring = field === "pointsMultiplier" || field === "firstSpawnPoints";

  return (
    <div className="min-w-0 space-y-2 self-end">
      <Label htmlFor={id}>{t(`events.guard.${field}`)}</Label>
      <Input
        id={id}
        type="number"
        className="tabular-nums"
        step={scoring ? 0.01 : 1}
        required={
          field === "pointsMultiplier" || field === "patrolFreshMinutes"
        }
        max={field === "patrolFreshMinutes" ? 60 : undefined}
        min={minimum(field, value)}
        value={value[field]}
        onChange={(event) =>
          onChange({ ...value, [field]: event.target.value })
        }
      />
    </div>
  );
}
