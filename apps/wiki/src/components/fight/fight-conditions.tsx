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
import {
  type FightStarter,
  SIMULATION_RUN_OPTIONS,
} from "@/lib/fight/fight-run";
import { FightRunsSelect } from "./fight-runs-select";
import { FightStarterSelect } from "./fight-starter-select";

type FightConditionsProps = {
  runs: number;
  onRunsChange: (runs: number) => void;
  levelAdvantage: boolean;
  onLevelAdvantageChange: (levelAdvantage: boolean) => void;
  starter: FightStarter;
  onStarterChange: (starter: FightStarter) => void;
  disabled: boolean;
};

export function FightConditions({
  runs,
  onRunsChange,
  levelAdvantage,
  onLevelAdvantageChange,
  starter,
  onStarterChange,
  disabled,
}: FightConditionsProps) {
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
        <SettingRow
          label={t("fightPage.runsLabel")}
          labelId={runsId}
          description={t("fightPage.conditions.runsHint")}
        >
          <FightRunsSelect
            options={SIMULATION_RUN_OPTIONS}
            value={runs}
            onChange={onRunsChange}
            disabled={disabled}
          />
        </SettingRow>
        <SettingRow label={t("fightPage.starter.label")} labelId={starterId}>
          <FightStarterSelect
            value={starter}
            onChange={onStarterChange}
            disabled={disabled}
          />
        </SettingRow>
        <SwitchRow
          label={t("fightPage.levelAdvantage")}
          description={t("buildFinder.levelAdvantageHint")}
          checked={levelAdvantage}
          onChange={onLevelAdvantageChange}
          disabled={disabled}
        />
      </PopoverContent>
    </Popover>
  );
}
