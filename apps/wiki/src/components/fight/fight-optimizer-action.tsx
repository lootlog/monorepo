import { Sparkles, Square } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { t } from "@/i18n/messages";

type FightOptimizerActionProps = {
  isRunning: boolean;
  disabled: boolean;
  onStart: () => void;
  onCancel: () => void;
};

export function FightOptimizerAction({
  isRunning,
  disabled,
  onStart,
  onCancel,
}: FightOptimizerActionProps) {
  if (isRunning) {
    return (
      <Button type="button" size="xs" variant="outline" onClick={onCancel}>
        <Square aria-hidden="true" className="size-3 fill-current" />
        {t("fightPage.cancel")}
      </Button>
    );
  }

  return (
    <Button type="button" size="xs" disabled={disabled} onClick={onStart}>
      <Sparkles aria-hidden="true" />
      {t("fightPage.optimizer.start")}
    </Button>
  );
}
