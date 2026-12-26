import { badgeVariants } from "@lootlog/ui/lib/badge-variants";
import { ThemedIcon } from "@lootlog/ui/components/themed-icon";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { cn } from "cn";
import {
  BATTLE_RESULT_STATUS_CONFIG,
  type BattleResultStatusValue,
} from "./battle-result-status-config";
import { useTranslation } from "react-i18next";

type BattleResultStatusProps = {
  className?: string;
  result?: BattleResultStatusValue | null;
  showLabel?: boolean;
};

const isBattleResultStatusValue = (
  result: BattleResultStatusProps["result"],
): result is BattleResultStatusValue =>
  result !== null &&
  result !== undefined &&
  Object.prototype.hasOwnProperty.call(BATTLE_RESULT_STATUS_CONFIG, result);

export function BattleResultStatus({
  className,
  result,
  showLabel = false,
}: BattleResultStatusProps) {
  const { t } = useTranslation();

  if (!isBattleResultStatusValue(result)) {
    return null;
  }

  const resultConfig = BATTLE_RESULT_STATUS_CONFIG[result];
  const ResultIcon = resultConfig.icon;
  const resultLabel = t(resultConfig.labelKey);

  const badge = (
    <span
      role="img"
      aria-label={resultLabel}
      className={cn(
        badgeVariants({ variant: resultConfig.variant, size: "sm" }),
        "min-h-6 justify-center text-xs",
        !showLabel && "size-6 min-w-6 p-0",
        className,
      )}
    >
      <ThemedIcon icon={ResultIcon} className="size-3.5" aria-hidden="true" />
      {showLabel && <span>{resultLabel}</span>}
    </span>
  );

  if (showLabel) return badge;

  return (
    <Tooltip>
      <TooltipTrigger render={badge} />
      <TooltipContent>{resultLabel}</TooltipContent>
    </Tooltip>
  );
}
