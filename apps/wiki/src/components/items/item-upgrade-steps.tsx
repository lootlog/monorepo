import { cn } from "cn";
import { t } from "@/i18n/messages";
import {
  UPGRADE_LEVELS,
  type UpgradeLevel,
  upgradedItemLevel,
} from "@lootlog/domain/item-upgrade";

type ItemUpgradeStepsProps = {
  itemLevel: number;
  value: UpgradeLevel;
  onChange: (upgrade: UpgradeLevel) => void;
};

export function ItemUpgradeSteps({
  itemLevel,
  value,
  onChange,
}: ItemUpgradeStepsProps) {
  return (
    <fieldset>
      <legend className="sr-only">{t("upgrade.label")}</legend>
      <div className="grid grid-cols-6 gap-1.5 sm:gap-2">
        {UPGRADE_LEVELS.map((level) => {
          const isChosen = level === value;
          const isReached = level <= value;

          return (
            <label
              key={level}
              className={cn(
                "relative flex cursor-pointer flex-col items-center gap-0.5 rounded-lg border px-1 py-2 transition-[background-color,border-color,box-shadow] duration-200 has-focus-visible:ring-2 has-focus-visible:ring-ring motion-reduce:transition-none",
                isChosen
                  ? "border-[color-mix(in_oklab,var(--item-rarity)_70%,transparent)] bg-[color-mix(in_oklab,var(--item-rarity)_12%,transparent)]"
                  : isReached
                    ? "border-[color-mix(in_oklab,var(--item-rarity)_35%,var(--border))] bg-[color-mix(in_oklab,var(--item-rarity)_5%,transparent)] hover:bg-accent/30"
                    : "border-border/60 hover:border-border hover:bg-accent/30",
              )}
            >
              <input
                type="radio"
                name="item-upgrade"
                value={level}
                checked={isChosen}
                onChange={() => onChange(level)}
                className="sr-only"
              />
              <span
                className={cn(
                  "text-base font-semibold tabular-nums sm:text-lg",
                  isReached ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {t("upgrade.level", { level })}
              </span>
              <span className="text-2xs text-muted-foreground tabular-nums sm:text-xs">
                {t("upgrade.effectiveLevelValue", {
                  level: upgradedItemLevel(itemLevel, level),
                })}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
