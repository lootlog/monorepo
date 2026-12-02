import { useId } from "react";
import { Field, FieldLabel } from "@lootlog/ui/components/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { cn } from "cn";
import { t } from "@/i18n/messages";
import {
  isUpgradeBonusKey,
  UPGRADE_BONUS_GROUP_POWER,
  type UpgradeBonusKey,
  type UpgradeBonusOption,
} from "@lootlog/domain/item-upgrade";
import {
  formatUpgradeBonusValue,
  upgradeBonusName,
} from "@/lib/upgrade-bonus-text";

const NO_BONUS = "none";

export function UpgradeBonusSelect({
  options,
  value,
  onChange,
  label = t("upgrade.bonus"),
  compact = false,
}: {
  options: ReadonlyArray<UpgradeBonusOption>;
  value: UpgradeBonusKey | undefined;
  onChange: (value: UpgradeBonusKey | undefined) => void;
  label?: string;
  compact?: boolean;
}) {
  const id = useId();

  const items = [
    { value: NO_BONUS, label: t("upgrade.bonusNone") },
    ...options.map((option) => ({
      value: option.key,
      label: `${upgradeBonusName(option.key)} ${formatUpgradeBonusValue(option)}`,
    })),
  ];

  return (
    <Field>
      <FieldLabel htmlFor={id} className={cn(compact && "sr-only")}>
        {label}
      </FieldLabel>
      <Select
        value={value ?? NO_BONUS}
        onValueChange={(next) =>
          onChange(next !== null && isUpgradeBonusKey(next) ? next : undefined)
        }
        items={items}
      >
        <SelectTrigger
          id={id}
          size={compact ? "sm" : "default"}
          className="w-full"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NO_BONUS}>{t("upgrade.bonusNone")}</SelectItem>
          {UPGRADE_BONUS_GROUP_POWER.map((_power, group) => {
            const inGroup = options.filter((option) => option.group === group);

            if (inGroup.length === 0) return null;

            return (
              <SelectGroup key={group}>
                <SelectSeparator />
                <SelectLabel>{t(`upgrade.bonusGroups.${group}`)}</SelectLabel>
                {inGroup.map((option) => (
                  <SelectItem key={option.key} value={option.key}>
                    <span className="min-w-0 flex-1 truncate">
                      {upgradeBonusName(option.key)}
                    </span>
                    <span className="font-semibold text-primary tabular-nums">
                      {formatUpgradeBonusValue(option)}
                    </span>
                  </SelectItem>
                ))}
              </SelectGroup>
            );
          })}
        </SelectContent>
      </Select>
    </Field>
  );
}
