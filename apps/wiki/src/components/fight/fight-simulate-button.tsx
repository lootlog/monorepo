import { Square, Swords } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { t } from "@/i18n/messages";

type FightSimulateButtonProps = {
  isRunning: boolean;
  canSimulate: boolean;
  onSimulate: () => void;
  onCancel: () => void;
  className?: string;
};

export function FightSimulateButton({
  isRunning,
  canSimulate,
  onSimulate,
  onCancel,
  className,
}: FightSimulateButtonProps) {
  return isRunning ? (
    <Button
      size="sm"
      variant="outline"
      className={className}
      onClick={onCancel}
    >
      <Square aria-hidden="true" className="size-3 fill-current" />
      {t("fightPage.cancel")}
    </Button>
  ) : (
    <Button
      size="sm"
      className={className}
      onClick={onSimulate}
      disabled={!canSimulate}
    >
      <Swords aria-hidden="true" />
      {t("fightPage.simulate")}
    </Button>
  );
}
