import { Shirt } from "lucide-react";
import { Button } from "@lootlog/ui/components/button";
import { t } from "@/i18n/messages";
import { Hint } from "@/components/common/hint";

export function CalculatorFromSetButton({
  onClick,
  disabled,
}: {
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <Hint label={t("calculators.fromSetDescription")}>
      <Button
        type="button"
        variant="outline"
        size="xs"
        icon={<Shirt />}
        disabled={disabled}
        onClick={onClick}
      >
        {t("calculators.fromSet")}
      </Button>
    </Hint>
  );
}
