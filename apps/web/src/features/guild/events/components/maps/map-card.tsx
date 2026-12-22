import { MapRelief } from "./map-relief";
import { MapCardSelfAssignButton } from "./map-card-self-assign-button";
import { MapCardPlayers } from "./map-card-players";
import { MapCardStatus } from "./map-card-status";
import { useMapAssignment } from "../../hooks/use-map-assignment";
import { MapCardTitle } from "./map-card-title";
import { useState, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
import { Checkbox } from "@lootlog/ui/components/checkbox";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@lootlog/ui/components/tooltip";
import { Users } from "lucide-react";
import { cn } from "cn";
import { useAssignmentCountdown } from "../../hooks/utils/use-assignment-countdown";
import type { EventMap } from "@/lib/api/event-types";
import type { PlayerPresence } from "@/lib/gateway-client";
import {
  isWindowActive,
  type WindowStatus,
} from "../../hooks/use-window-status";
import {
  onEventMap,
  OCCUPANCY_BACKGROUND_CLASS,
  WINDOW_CLOSED_CLASS,
  type MapOccupancy,
  type GuardPolicy,
} from "./map-status";

interface MapCardProps {
  map: EventMap;
  policy?: GuardPolicy;
  occupancy: MapOccupancy;
  now: number;
  selected?: boolean;
  onSelectedChange?: (mapId: string, selected: boolean) => void;
  canManage: boolean;
  canJoin: boolean;
  currentMemberId?: number;
  presenceData?: Map<string, PlayerPresence[]>;
  actionsDisabled?: boolean;
  assignmentDisabled: boolean;
  assignmentEnabledAt?: number | null;
  assignmentDisabledMessage?: string | null;
  onSelfAssignClick?: (mapId: string) => Promise<readonly string[]>;
  onSelfUnassignClick?: (mapId: string) => Promise<readonly string[]>;
  onManageClick?: (mapId: string) => void;
  windowStatus: WindowStatus;
  eventEnded?: boolean;
}

export const MapCard = ({
  map,
  policy,
  occupancy,
  now,
  selected = false,
  onSelectedChange,
  canManage,
  canJoin,
  currentMemberId,
  presenceData,
  actionsDisabled,
  assignmentDisabled,
  assignmentEnabledAt,
  assignmentDisabledMessage,
  onSelfAssignClick,
  onSelfUnassignClick,
  onManageClick,
  windowStatus,
  eventEnded,
}: MapCardProps) => {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);

  const { pendingAction, runAssignment } = useMapAssignment(map.id, {
    assign: onSelfAssignClick,
    unassign: onSelfUnassignClick,
  });

  const isAssignedToMe = map.assignedMembers.some(
    (member) => member.id === currentMemberId,
  );

  const playersOnMap = presenceData
    ? Array.from(presenceData.values()).flatMap((players) =>
        players.filter((player) => onEventMap(map, player)),
      )
    : [];

  const { isEnabled: isAssignmentEnabled, formattedTime: countdownTime } =
    useAssignmentCountdown(assignmentDisabled, assignmentEnabledAt);

  const isActionDisabled = Boolean(pendingAction || actionsDisabled);
  const isAssignDisabled = !isAssignmentEnabled || isActionDisabled;

  const windowActive = isWindowActive(windowStatus);
  const selectable = canJoin && onSelectedChange !== undefined;

  const hasPlayersToShow = playersOnMap.length > 0;
  const manageActionLabel = t("events.maps.manageShort");
  const assignmentTooltipContent = getAssignmentTooltipContent();

  function getAssignmentTooltipContent() {
    if (isAssignmentEnabled) return t("events.maps.assignSelf");

    if (assignmentDisabledMessage) return assignmentDisabledMessage;

    if (countdownTime)
      return t("events.maps.assignmentDisabledWithTime", {
        time: countdownTime,
      });

    return t("events.maps.assignmentDisabled");
  }

  const handleRowDoubleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!canJoin || !isAssignmentEnabled || pendingAction || actionsDisabled)
      return;

    const target = event.target;

    if (
      target instanceof Element &&
      target.closest("button, [data-map-row-actions]")
    ) {
      return;
    }

    if (isAssignedToMe) {
      void runAssignment("unassign");

      return;
    }

    void runAssignment("assign");
  };

  return (
    <div
      className={cn(
        "transition-colors",
        windowActive
          ? OCCUPANCY_BACKGROUND_CLASS[occupancy.state]
          : WINDOW_CLOSED_CLASS,
      )}
      role="group"
      aria-label={map.mapName}
      data-map-card={map.id}
    >
      {/* oxlint-disable-next-line react-doctor/no-static-element-interactions -- double-click is a pointer shortcut for the assign button in this row, which stays the accessible control */}
      <div
        className={cn(
          "flex min-h-14 items-center gap-2 px-3 py-2",
          isAssignmentEnabled && canJoin && "cursor-pointer",
        )}
        onMouseDown={(event) => {
          if (event.detail > 1) event.preventDefault();
        }}
        onDoubleClick={handleRowDoubleClick}
      >
        {selectable && (
          <Checkbox
            data-map-row-actions
            aria-label={t("events.maps.selection.map", { name: map.mapName })}
            checked={selected}
            disabled={actionsDisabled}
            onCheckedChange={(checked) => onSelectedChange(map.id, checked)}
          />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex min-h-5 min-w-0 items-center gap-2">
            <MapCardTitle
              map={map}
              isExpandable={hasPlayersToShow}
              isExpanded={isExpanded}
              onToggle={() => setIsExpanded((expanded) => !expanded)}
            />
          </div>

          <MapCardStatus
            map={map}
            mine={isAssignedToMe}
            policy={policy}
            occupancy={occupancy}
            now={now}
            presenceData={presenceData}
            windowStatus={windowStatus}
            eventEnded={eventEnded}
          />
        </div>

        <div
          className="flex shrink-0 items-center gap-1"
          data-map-row-actions
          onDoubleClick={(event) => event.stopPropagation()}
        >
          {canManage && (
            <Tooltip>
              <TooltipTrigger
                render={
                  <span className="inline-flex">
                    <Button
                      variant="outline"
                      size="icon-sm"
                      onClick={() => onManageClick?.(map.id)}
                      disabled={isAssignDisabled}
                      aria-label={manageActionLabel}
                    >
                      <Users className="size-4" />
                    </Button>
                  </span>
                }
              />
              <TooltipContent>
                {isAssignmentEnabled
                  ? manageActionLabel
                  : assignmentTooltipContent}
              </TooltipContent>
            </Tooltip>
          )}

          {canJoin && (
            <MapCardSelfAssignButton
              isAssignedToMe={isAssignedToMe}
              pendingAction={pendingAction}
              isActionDisabled={isActionDisabled}
              isAssignDisabled={isAssignDisabled}
              assignmentTooltipContent={assignmentTooltipContent}
              runAssignment={runAssignment}
            />
          )}
        </div>
      </div>

      {canJoin &&
        currentMemberId !== undefined &&
        (isAssignedToMe || Boolean(map.reliefRequests?.length)) && (
          <MapRelief
            indented={selectable}
            onConfirm={() => void runAssignment("assign")}
            map={map}
            memberId={currentMemberId}
            assigned={isAssignedToMe}
          />
        )}
      {isExpanded && hasPlayersToShow && (
        <MapCardPlayers indented={selectable} players={playersOnMap} />
      )}
    </div>
  );
};
