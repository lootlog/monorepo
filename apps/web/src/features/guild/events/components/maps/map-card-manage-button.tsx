import { Button } from "@lootlog/ui/components/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { Users } from "lucide-react";
import { useTranslation } from "react-i18next";

export const MapCardManageButton = ({
  onManage,
  isActionDisabled,
  blockedReason,
}: {
  onManage: () => void;
  isActionDisabled: boolean;
  blockedReason: string | undefined;
}) => {
  const { t } = useTranslation();
  const label = t("events.maps.manageShort");

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span className="inline-flex">
            <Button
              variant="outline"
              size="icon-sm"
              onClick={onManage}
              disabled={isActionDisabled || blockedReason !== undefined}
              aria-label={label}
            >
              <Users className="size-4" />
            </Button>
          </span>
        }
      />
      <TooltipContent>{blockedReason ?? label}</TooltipContent>
    </Tooltip>
  );
};
