import { TacticSelect } from "@/components/tactics/tactic-select";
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
    <TacticSelect
      value={value}
      options={items}
      label={t("fightPage.starter.label")}
      disabled={disabled}
      onChange={(next) => {
        const starter = FIGHT_STARTERS.find((option) => option === next);

        if (starter !== undefined) onChange(starter);
      }}
    />
  );
}
