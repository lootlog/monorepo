import { ChoiceCard } from "@/components/common/choice-card";
import { t } from "@/i18n/messages";
import {
  UPGRADE_BONUS_GROUP_POWER,
  type UpgradeBonusKey,
  type UpgradeBonusOption,
} from "@lootlog/domain/item-upgrade";
import {
  formatOfferChance,
  formatUpgradeBonusValue,
  upgradeBonusName,
} from "@/lib/upgrade-bonus-text";

type ItemUpgradeBonusPickerProps = {
  options: ReadonlyArray<UpgradeBonusOption>;
  value: UpgradeBonusKey | undefined;
  onChange: (bonus: UpgradeBonusKey | undefined) => void;
};

const OPTION_CLASS_NAME =
  "flex-row items-baseline justify-between gap-3 px-3 py-2";

export function ItemUpgradeBonusPicker({
  options,
  value,
  onChange,
}: ItemUpgradeBonusPickerProps) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="sr-only">{t("upgrade.bonus")}</legend>
      <ChoiceCard
        name="item-upgrade-bonus"
        value=""
        checked={!value}
        onChange={() => onChange(undefined)}
        className={`${OPTION_CLASS_NAME} self-start`}
      >
        <span className="text-sm font-medium text-foreground">
          {t("upgrade.bonusNone")}
        </span>
      </ChoiceCard>
      {UPGRADE_BONUS_GROUP_POWER.map((_power, group) => {
        const groupOptions = options.filter((option) => option.group === group);
        const offerChance = groupOptions[0]?.offerChance;

        return (
          <div key={group} className="flex flex-col gap-1.5">
            <h4 className="flex items-baseline gap-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
              {t(`upgrade.bonusGroups.${group}`)}
              {offerChance === undefined ? null : (
                <span className="font-normal tracking-normal normal-case tabular-nums">
                  {formatOfferChance(offerChance)}
                </span>
              )}
            </h4>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-1.5">
              {groupOptions.map((option) => (
                <ChoiceCard
                  key={option.key}
                  name="item-upgrade-bonus"
                  value={option.key}
                  checked={option.key === value}
                  onChange={() => onChange(option.key)}
                  className={OPTION_CLASS_NAME}
                >
                  <span className="min-w-0 text-sm leading-tight text-foreground/90">
                    {upgradeBonusName(option.key)}
                  </span>
                  <span className="shrink-0 text-sm font-semibold text-foreground tabular-nums">
                    {formatUpgradeBonusValue(option)}
                  </span>
                </ChoiceCard>
              ))}
            </div>
          </div>
        );
      })}
    </fieldset>
  );
}
