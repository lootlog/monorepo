import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@lootlog/ui/components/select";
import { t } from "@/i18n/messages";
import { FIGHT_STARTERS, type FightStarter } from "@/lib/fight/fight-run";

type FightStarterSelectProps = {
  value: FightStarter;
  onChange: (starter: FightStarter) => void;
  disabled: boolean;
};

export function FightStarterSelect({
  value,
  onChange,
  disabled,
}: FightStarterSelectProps) {
  const items = FIGHT_STARTERS.map((starter) => ({
    value: starter,
    label: t(`fightPage.starter.${starter}`),
  }));

  return (
    <Select
      value={value}
      onValueChange={(next) => {
        const starter = FIGHT_STARTERS.find((option) => option === next);

        if (starter !== undefined) onChange(starter);
      }}
      items={items}
      disabled={disabled}
    >
      <SelectTrigger size="sm" aria-label={t("fightPage.starter.label")}>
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
