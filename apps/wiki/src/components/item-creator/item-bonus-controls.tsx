import { RotateCcw } from "lucide-react";
import {
  bonusBudget,
  type CreatedItem,
  spentBonuses,
} from "@lootlog/domain/item-creation";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@lootlog/ui/components/toggle-group";
import { cn } from "cn";
import { Hint } from "@/components/common/hint";
import { t } from "@/i18n/messages";
import { TestItemAction } from "./test-item-action";

const NONSTANDARD = "nonstandard";

const ENGINE_NAMES = "engine-names";

type ItemBonusControlsProps = {
  item: CreatedItem;
  allowNonstandard: boolean;
  engineNames: boolean;
  onAllowNonstandardChange: (allow: boolean) => void;
  onEngineNamesChange: (engineNames: boolean) => void;
  onResetBonuses: () => void;
};

export function ItemBonusControls({
  item,
  allowNonstandard,
  engineNames,
  onAllowNonstandardChange,
  onEngineNamesChange,
  onResetBonuses,
}: ItemBonusControlsProps) {
  const spent = spentBonuses(item);
  const budget = bonusBudget(item);
  const left = budget - spent;

  return (
    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
      <p
        aria-live="polite"
        className={cn(
          "flex shrink-0 items-baseline gap-1.5 text-xs font-medium tabular-nums",
          left < 0
            ? "text-destructive"
            : left === 0
              ? "text-signal-ready"
              : "text-muted-foreground",
        )}
      >
        <span className="text-sm font-semibold">
          <span className="sr-only">{t("itemCreator.budgetLabel")} </span>
          {spent}/{budget}
        </span>
        <span className="max-sm:sr-only">
          {left < 0
            ? t("itemCreator.budgetOver", { count: -left })
            : left === 0
              ? t("itemCreator.budgetDone")
              : t("itemCreator.budgetLeft", { count: left })}
        </span>
      </p>

      <ToggleGroup
        aria-label={t("itemCreator.viewOptions")}
        multiple
        variant="outline"
        size="sm"
        value={[
          ...(allowNonstandard ? [NONSTANDARD] : []),
          ...(engineNames ? [ENGINE_NAMES] : []),
        ]}
        onValueChange={(values) => {
          if (values.includes(NONSTANDARD) !== allowNonstandard)
            onAllowNonstandardChange(!allowNonstandard);

          if (values.includes(ENGINE_NAMES) !== engineNames)
            onEngineNamesChange(!engineNames);
        }}
      >
        <Hint label={t("itemCreator.allowNonstandardDescription")}>
          <ToggleGroupItem value={NONSTANDARD}>
            {t("itemCreator.allowNonstandard")}
          </ToggleGroupItem>
        </Hint>
        <ToggleGroupItem value={ENGINE_NAMES}>
          {t("itemCreator.engineNames")}
        </ToggleGroupItem>
      </ToggleGroup>

      <TestItemAction
        label={t("itemCreator.resetBonuses")}
        icon={<RotateCcw aria-hidden="true" />}
        onClick={onResetBonuses}
      />
    </div>
  );
}
