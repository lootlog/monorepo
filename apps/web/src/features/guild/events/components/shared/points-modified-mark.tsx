import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { Info } from "lucide-react";
import { useTranslation } from "react-i18next";

export const PointsModifiedMark = () => {
  const { t } = useTranslation();

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            className="inline-flex size-6 shrink-0 items-center justify-center text-signal-timer"
            tabIndex={0}
            aria-label={t("events.points.modified")}
          >
            <Info className="size-3.5" />
          </span>
        }
      />
      <TooltipContent>
        <p>{t("events.points.modified")}</p>
      </TooltipContent>
    </Tooltip>
  );
};
