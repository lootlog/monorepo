import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useId } from "react";
import { Button } from "@lootlog/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@lootlog/ui/components/popover";
import { formatNumber } from "@lootlog/domain/locale";
import { SettingRow } from "@/components/common/setting-row";
import { SwitchRow } from "@/components/common/switch-row";
import { t } from "@/i18n/messages";
import type { FightConditionValues } from "@/lib/fight/fight-conditions";
import { FightRunsSelect } from "./fight-runs-select";
import { FightStarterSelect } from "./fight-starter-select";

type Conditions<Runs extends number> = FightConditionValues & {
  runs: Runs;
};

type FightConditionsProps<Runs extends number> = {
  runOptions: readonly Runs[];
  runsLabel: string;
  runsHint: string;
  conditions: Conditions<Runs>;
  onChange: (change: Partial<Conditions<Runs>>) => void;
  disabled: boolean;
};

export function FightConditions<Runs extends number>({
  runOptions,
  runsLabel,
  runsHint,
  conditions: { runs, starter, levelAdvantage, withoutBlessings },
  onChange,
  disabled,
}: FightConditionsProps<Runs>) {
  const runsId = useId();
  const starterId = useId();

  return (
    <Popover>
      <PopoverTrigger
        render={<Button type="button" size="sm" variant="outline" />}
      >
        <SlidersHorizontal aria-hidden="true" />
        <span className="max-sm:sr-only">
          {t("fightPage.conditions.title")}
        </span>
        <span className="font-normal text-muted-foreground">
          {t("fightPage.runsOption", { runs: formatNumber(runs) })}
        </span>
        <ChevronDown aria-hidden="true" className="opacity-50" />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[min(24rem,calc(100vw-2rem))] px-4 py-1"
      >
        <SettingRow label={runsLabel} labelId={runsId} description={runsHint}>
          <FightRunsSelect
            options={runOptions}
            value={runs}
            onChange={(runs) => onChange({ runs })}
            disabled={disabled}
            label={runsLabel}
          />
        </SettingRow>
        <SettingRow label={t("fightPage.starter.label")} labelId={starterId}>
          <FightStarterSelect
            value={starter}
            onChange={(starter) => onChange({ starter })}
            disabled={disabled}
          />
        </SettingRow>
        <SwitchRow
          label={t("fightPage.levelAdvantage")}
          description={t("buildFinder.levelAdvantageHint")}
          checked={levelAdvantage}
          onChange={(levelAdvantage) => onChange({ levelAdvantage })}
          disabled={disabled}
        />
        <SwitchRow
          label={t("buildFinder.withoutBlessings")}
          checked={withoutBlessings}
          onChange={(withoutBlessings) => onChange({ withoutBlessings })}
          disabled={disabled}
        />
      </PopoverContent>
    </Popover>
  );
}
