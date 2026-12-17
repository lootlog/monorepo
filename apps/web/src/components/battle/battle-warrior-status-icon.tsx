import { EmergencyExitIcon } from "@/components/battle/emergency-exit-icon";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { Flag, Skull } from "lucide-react";
import { useTranslation } from "react-i18next";

type BattleWarriorStatus = "dead" | "surrendered" | "fled";

const STATUS_ICONS = {
  dead: <Skull className="size-3" aria-hidden="true" />,
  surrendered: <Flag className="size-3" aria-hidden="true" />,
  fled: <EmergencyExitIcon size={12} aria-hidden="true" />,
} satisfies Record<BattleWarriorStatus, React.ReactNode>;

export function BattleWarriorStatusIcon({
  status,
}: {
  status: BattleWarriorStatus;
}) {
  const { t } = useTranslation();
  const label = t(`battleUi.team.status.${status}`);

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span
            role="img"
            aria-label={label}
            tabIndex={0}
            className="inline-flex shrink-0 text-muted-foreground"
          >
            {STATUS_ICONS[status]}
          </span>
        }
      />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
