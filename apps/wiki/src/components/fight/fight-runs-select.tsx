import { TacticSelect } from "@/components/tactics/tactic-select";
import { formatNumber } from "@lootlog/domain/locale";
import { t } from "@/i18n/messages";

type FightRunsSelectProps<Runs extends number> = {
  options: readonly Runs[];
  value: Runs;
  onChange: (runs: Runs) => void;
  disabled: boolean;
  label?: string;
};

export function FightRunsSelect<Runs extends number>({
  options,
  value,
  onChange,
  disabled,
  label = t("fightPage.runsLabel"),
}: FightRunsSelectProps<Runs>) {
  const items = options.map((runs) => ({
    value: String(runs),
    label: t("fightPage.runsOption", { runs: formatNumber(runs) }),
  }));

  return (
    <TacticSelect
      value={String(value)}
      options={items}
      label={label}
      disabled={disabled}
      onChange={(next) => {
        const runs = options.find((option) => String(option) === next);

        if (runs !== undefined) onChange(runs);
      }}
    />
  );
}
