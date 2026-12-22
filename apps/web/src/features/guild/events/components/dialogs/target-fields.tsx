import { useTranslation } from "react-i18next";
import { DisclosureSection } from "@/components/common/disclosure-section";
import { targetOptions, type TargetPolicy } from "../../utils/target-policy";
import { EventSelect } from "../shared/event-select";
import { TargetNumberField } from "./target-number-field";

const GRID_CLASS = "grid gap-4 sm:grid-cols-2 sm:gap-3";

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

  const choice = (
    key:
      | "npcType"
      | "guardMode"
      | "rollover"
      | "expiryPolicy"
      | "settlementPolicy",
  ) => (
    <EventSelect
      key={key}
      label={t(`events.guard.${key}`)}
      value={value[key]}
      values={targetOptions[key]}
      describe={(option) => t(`events.guard.${option}`)}
      onChange={(next) => onChange({ ...value, [key]: next })}
    />
  );

  return (
    <div className="space-y-4">
      <div className={GRID_CLASS}>
        {choice("npcType")}
        {choice("guardMode")}
        <TargetNumberField
          field="minCharacterLevel"
          value={value}
          onChange={onChange}
        />
        <TargetNumberField
          field="maxCharacterLevel"
          value={value}
          onChange={onChange}
        />
        {canScore && (
          <>
            <TargetNumberField
              field="pointsMultiplier"
              value={value}
              onChange={onChange}
            />
            <TargetNumberField
              field="firstSpawnPoints"
              value={value}
              onChange={onChange}
            />
          </>
        )}
      </div>
      <div className="overflow-hidden rounded-lg border">
        <DisclosureSection
          level="group"
          title={t("events.wizard.advanced")}
          keepMounted
        >
          <div className={`${GRID_CLASS} p-3`}>
            {choice("settlementPolicy")}
            {choice("expiryPolicy")}
            {choice("rollover")}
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
            <TargetNumberField
              field="lateToleranceMinutes"
              value={value}
              onChange={onChange}
            />
            <TargetNumberField
              field="patrolFreshMinutes"
              value={value}
              onChange={onChange}
            />
          </div>
        </DisclosureSection>
      </div>
      <p className="text-xs text-muted-foreground">{t("events.guard.hint")}</p>
    </div>
  );
}
