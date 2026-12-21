import { canInspectEventPoint } from "../../utils/scoring-presentation";
import type { KillHistoryMemberEntry } from "@lootlog/client/main";
import { Button } from "@lootlog/ui/components/button";
import { cn } from "cn";
import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";

type MemberKillBreakdownToggleProps = {
  kill: KillHistoryMemberEntry;
  isExpanded: boolean;
  onToggle: () => void;
};

export const MemberKillBreakdownToggle = ({
  kill,
  isExpanded,
  onToggle,
}: MemberKillBreakdownToggleProps) => {
  const { t } = useTranslation();

  if (!canInspectEventPoint(kill.memberPoint)) return null;

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-expanded={isExpanded}
      aria-label={t(
        isExpanded
          ? "events.kills.collapseBreakdown"
          : "events.kills.expandBreakdown",
        { monsterName: kill.heroNpc.npcName },
      )}
      onClick={onToggle}
      className="text-muted-foreground hover:text-foreground"
    >
      <ChevronDown
        className={cn(
          "size-4 transition-[rotate] duration-200 ease-emphasized motion-reduce:transition-none",
          isExpanded && "rotate-180",
        )}
      />
    </Button>
  );
};
