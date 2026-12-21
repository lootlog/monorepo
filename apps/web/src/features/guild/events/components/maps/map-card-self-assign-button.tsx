import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { SuccessCheckIcon } from "@lootlog/ui/components/success-check-icon";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { UserPlus, X } from "lucide-react";
import { useSelfAssignmentFlash } from "./use-self-assignment-flash";

type MapCardSelfAssignButtonProps = {
  isAssignedToMe: boolean;
  pendingAction: "assign" | "unassign" | null;
  isActionDisabled: boolean;
  isAssignDisabled: boolean;
  assignmentTooltipContent: string;
  runAssignment: (action: "assign" | "unassign") => Promise<void>;
};

export const MapCardSelfAssignButton = ({
  isAssignedToMe,
  pendingAction,
  isActionDisabled,
  isAssignDisabled,
  assignmentTooltipContent,
  runAssignment,
}: MapCardSelfAssignButtonProps) => {
  const { t } = useTranslation();
  const isAssignmentConfirmed = useSelfAssignmentFlash(isAssignedToMe);

  return isAssignedToMe ? (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost-destructive"
            size="icon-sm"
            loading={pendingAction === "unassign"}
            disabled={isActionDisabled}
            icon={isAssignmentConfirmed ? <SuccessCheckIcon /> : <X />}
            onClick={() => void runAssignment("unassign")}
            aria-label={t("events.maps.unassignSelf")}
          />
        }
      />
      <TooltipContent>{t("events.maps.unassignSelf")}</TooltipContent>
    </Tooltip>
  ) : (
    <Tooltip>
      <TooltipTrigger
        render={
          <span className="inline-flex">
            <Button
              variant="outline"
              size="icon-sm"
              loading={pendingAction === "assign"}
              icon=<UserPlus />
              onClick={() => void runAssignment("assign")}
              disabled={isAssignDisabled}
              aria-label={t("events.maps.assignSelf")}
            />
          </span>
        }
      />
      <TooltipContent>{assignmentTooltipContent}</TooltipContent>
    </Tooltip>
  );
};
