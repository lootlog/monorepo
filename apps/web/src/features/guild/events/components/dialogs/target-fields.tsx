import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Label } from "@lootlog/ui/components/label";
import { Input } from "@lootlog/ui/components/input";
import { targetOptions, type TargetPolicy } from "../../utils/target-policy";
import { EventSelect } from "../shared/event-select";

export function TargetFields({
  value,
  onChange,
  canScore,
}: {
  value: TargetPolicy;
  onChange: (value: TargetPolicy) => void;
  canScore: boolean;
}) {
  const { t } = useTranslation();
  const id = useId();

  return (
    <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
      {(
        [
          "npcType",
          "guardMode",
          "rollover",
          "expiryPolicy",
          "settlementPolicy",
        ] as const
      ).map((key) => (
        <EventSelect
          key={key}
          label={t(`events.guard.${key}`)}
          value={value[key]}
          values={targetOptions[key]}
          describe={(option) => t(`events.guard.${option}`)}
          onChange={(next) => onChange({ ...value, [key]: next })}
        />
      ))}
      {value.guardMode === "AUTOMATIC" || !canScore ? (
        <p className="self-end text-sm text-muted-foreground">
          {t("events.guard.firstSpawnEligibility")} ·{" "}
          {t(
            "events.guard.eligible." +
              (value.guardMode === "AUTOMATIC"
                ? "ON_MAP"
                : value.firstSpawnEligibility),
          )}
        </p>
      ) : (
        <EventSelect
          label={t("events.guard.firstSpawnEligibility")}
          value={value.firstSpawnEligibility}
          values={targetOptions.firstSpawnEligibility}
          describe={(option) => t("events.guard.eligible." + option)}
          onChange={(firstSpawnEligibility) =>
            onChange({ ...value, firstSpawnEligibility })
          }
        />
      )}
      {(
        [
          "lateToleranceMinutes",
          "patrolFreshMinutes",
          "minCharacterLevel",
          "maxCharacterLevel",
          "pointsMultiplier",
          "firstSpawnPoints",
        ] as const
      ).map((key) => {
        const scoring =
          key === "pointsMultiplier" || key === "firstSpawnPoints";

        if (scoring && !canScore) return null;

        return (
          <div className="min-w-0 space-y-2 self-end" key={key}>
            <Label htmlFor={id + key}>{t(`events.guard.${key}`)}</Label>
            <Input
              id={id + key}
              type="number"
              className="tabular-nums"
              step={scoring ? 0.01 : 1}
              required={
                key === "pointsMultiplier" || key === "patrolFreshMinutes"
              }
              max={key === "patrolFreshMinutes" ? 60 : undefined}
              min={
                key === "maxCharacterLevel"
                  ? Number(value.minCharacterLevel) || 1
                  : key === "minCharacterLevel" || key === "patrolFreshMinutes"
                    ? 1
                    : 0
              }
              value={value[key]}
              onChange={(e) => onChange({ ...value, [key]: e.target.value })}
            />
          </div>
        );
      })}
      <p className="text-sm text-muted-foreground sm:col-span-2">
        {t("events.guard.hint")}
      </p>
    </div>
  );
}
