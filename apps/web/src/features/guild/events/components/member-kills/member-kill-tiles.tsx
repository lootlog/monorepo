import {
  LIST_TILE_INSET_CLASS,
  LIST_TILE_RULE_CLASS,
} from "@lootlog/ui/lib/list-tile";
import type { KillHistoryMemberEntry } from "@lootlog/client/main";
import { cn } from "cn";
import { useTranslation } from "react-i18next";
import { KillHistoryRow } from "../kills/kill-history-row";
import { MemberKillBreakdown } from "./member-kill-breakdown";
import { MemberKillBreakdownToggle } from "./member-kill-breakdown-toggle";
import { MemberKillPoints } from "./member-kill-points";
import { getMemberKillScoringViewModel } from "./member-kills-view-model";

type MemberKillTilesProps = {
  kills: KillHistoryMemberEntry[];
  guildId: string;
  eventId: string;
  expandedKillIds: readonly string[];
  onExpandedToggle: (killId: string) => void;
};

export const MemberKillTiles = ({
  kills,
  guildId,
  eventId,
  expandedKillIds,
  onExpandedToggle,
}: MemberKillTilesProps) => {
  const { t } = useTranslation();
  const expandedIds = new Set(expandedKillIds);

  return (
    <ul>
      {kills.map((kill) => {
        const isExpanded = expandedIds.has(kill.id);

        const { trackingPercentage, trackingTime } =
          getMemberKillScoringViewModel(kill, t);

        return (
          <li
            key={kill.id}
            data-list-tile
            className={cn(LIST_TILE_RULE_CLASS, isExpanded && "bg-primary/12")}
          >
            <KillHistoryRow eventId={eventId} guildId={guildId} kill={kill}>
              <div className="relative z-10 flex max-w-[32%] shrink-0 flex-col items-end gap-0.5 text-right text-sm">
                <MemberKillPoints kill={kill} />
                <span
                  title={`${t("events.kills.timeCoverage")} · ${t("events.kills.trackingDurationTime")}`}
                  className="text-xs text-muted-foreground tabular-nums"
                >
                  {trackingPercentage} · {trackingTime}
                </span>
              </div>
              <div className="relative z-10">
                <MemberKillBreakdownToggle
                  kill={kill}
                  isExpanded={isExpanded}
                  onToggle={() => onExpandedToggle(kill.id)}
                />
              </div>
            </KillHistoryRow>
            {isExpanded && (
              <div className={cn("pb-3", LIST_TILE_INSET_CLASS)}>
                <MemberKillBreakdown kill={kill} />
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
};
