import { cn } from "cn";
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
import { OVERLINE_CLASS } from "@/components/common/overline";

type ItemUpgradeBonusPickerProps = {
  options: ReadonlyArray<UpgradeBonusOption>;
  value: UpgradeBonusKey | undefined;
  onChange: (bonus: UpgradeBonusKey | undefined) => void;
};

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
        className="self-start px-3 py-2"
      >
        <span className="text-sm font-medium text-foreground">
          {t("upgrade.bonusNone")}
        </span>
      </ChoiceCard>
      {UPGRADE_BONUS_GROUP_POWER.map((_power, group) => {
        const groupOptions = options.filter((option) => option.group === group);
        const offerChance = groupOptions[0]?.offerChance;

        if (offerChance === undefined) return null;

        return (
          <div key={group} className="flex flex-col gap-2">
            <h4 className={cn("flex items-center gap-3", OVERLINE_CLASS)}>
              {t(`upgrade.bonusGroups.${group}`)}
              <span aria-hidden="true" className="h-px flex-1 bg-border" />
              <span className="font-normal tracking-normal normal-case tabular-nums">
                {formatOfferChance(offerChance)}
              </span>
            </h4>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2">
              {groupOptions.map((option) => (
                <ChoiceCard
                  key={option.key}
                  name="item-upgrade-bonus"
                  value={option.key}
                  checked={option.key === value}
                  onChange={() => onChange(option.key)}
                  className="justify-between gap-1 px-3 py-2.5"
                >
                  <span className="text-xs leading-tight text-pretty text-muted-foreground">
                    {upgradeBonusName(option.key)}
                  </span>
                  <span
                    className={cn(
                      "text-base leading-tight font-semibold text-balance tabular-nums",
                      option.key === value
                        ? "text-(--item-rarity)"
                        : "text-foreground",
                    )}
                  >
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
