import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "cn";
import type { FC } from "react";
import { useTranslation } from "@/i18n/translation";

type WindowMaxHeightActionProps = {
  currentMaxHeight: number;
  isArmed: boolean;
  onClick: () => void;
};

export const WindowMaxHeightAction: FC<WindowMaxHeightActionProps> = ({
  currentMaxHeight,
  isArmed,
  onClick,
}) => {
  const { t } = useTranslation("common");

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          size="xs"
          variant="ghost"
          aria-label={t("windowAutoHeight.maxHeightAria", {
            height: currentMaxHeight,
          })}
          className={cn(
            "ll:h-4 ll:min-w-10 ll:px-1.5 ll:text-[10px] ll:leading-none",
            isArmed
              ? "ll:border-blue-400/70 ll:bg-blue-400/15 ll:text-blue-200"
              : "ll:border-separator ll:bg-transparent ll:text-foreground/80 ll:hover:border-separator ll:hover:text-foreground/90",
          )}
          onClick={onClick}
        >
          {t("windowAutoHeight.maxHeightLabel", {
            height: currentMaxHeight,
          })}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {isArmed
          ? t("windowAutoHeight.armedTooltip")
          : t("windowAutoHeight.idleTooltip")}
      </TooltipContent>
    </Tooltip>
  );
};
