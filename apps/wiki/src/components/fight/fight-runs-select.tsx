import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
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
    <Select
      value={String(value)}
      onValueChange={(next) => {
        const runs = options.find((option) => String(option) === next);

        if (runs !== undefined) onChange(runs);
      }}
      items={items}
      disabled={disabled}
    >
      <SelectTrigger size="sm" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="min-w-fit">
        {items.map((option) => (
          <SelectItem
            key={option.value}
            value={option.value}
            className="whitespace-nowrap"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
