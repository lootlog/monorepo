import { MapRelief } from "./map-relief";
import { MapCardSelfAssignButton } from "./map-card-self-assign-button";
import { MapCardPlayers } from "./map-card-players";
import { MapCardAssignees } from "./map-card-assignees";
import { MapCardStatus } from "./map-card-status";
import { MapCardTitle } from "./map-card-title";
import { useState, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@lootlog/ui/components/button";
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
import type { CoverageGapResponseDto as CoverageGap } from "@lootlog/client/main";
import { MapCoverageTimer } from "./map-coverage-timer";

import {
  onEventMap,
  type STATUS_STYLES,
  WINDOW_CLOSED_STYLE,
  type MapStatus,
  type GuardPolicy,
} from "./map-status";

export interface MapCardProps {
  map: EventMap;
  policy?: GuardPolicy;
  status: MapStatus;
  style: (typeof STATUS_STYLES)[MapStatus];
  canManage: boolean;
  canJoin: boolean;
  currentMemberId?: number;
  presenceData?: Map<string, PlayerPresence[]>;
  actionsDisabled?: boolean;
  assignmentDisabled: boolean;
  assignmentEnabledAt?: number | null;
  assignmentDisabledMessage?: string | null;
  onSelfAssignClick?: (mapId: string) => void | Promise<void>;
  onSelfUnassignClick?: (mapId: string) => void | Promise<void>;
  onManageClick?: (mapId: string) => void;
  windowStatus?: WindowStatus;
  activeGap?: CoverageGap | null;
  eventEnded?: boolean;
}

export const MapCard = ({
  map,
  policy,
  status,
  style,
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
  windowStatus = "OPEN",
  activeGap,
  eventEnded,
}: MapCardProps) => {
  const { t } = useTranslation();
  const [isExpanded, setIsExpanded] = useState(false);

  const [pendingAction, setPendingAction] = useState<
    "assign" | "unassign" | null
  >(null);

  const changeAssignment = async (action: "assign" | "unassign") => {
    await (action === "assign"
      ? onSelfAssignClick?.(map.id)
      : onSelfUnassignClick?.(map.id));
  };

  const runAssignment = async (action: "assign" | "unassign") => {
    if (pendingAction) return;
    setPendingAction(action);
    await changeAssignment(action).finally(() => setPendingAction(null));
  };

  const assignedMembers = map.assignedMembers;
  const isAssignedToMe = assignedMembers.some((m) => m.id === currentMemberId);

  const playersOnMap = presenceData
    ? Array.from(presenceData.values()).flatMap((players) =>
        players.filter((player) => onEventMap(map, player)),
      )
    : [];

  const { isEnabled: isAssignmentEnabled, formattedTime: countdownTime } =
    useAssignmentCountdown(assignmentDisabled, assignmentEnabledAt);

  const isActionDisabled = Boolean(pendingAction || actionsDisabled);
  const isAssignDisabled = !isAssignmentEnabled || isActionDisabled;

  const effectiveStyle = isWindowActive(windowStatus)
    ? style
    : WINDOW_CLOSED_STYLE;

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
      className={cn("transition-colors", effectiveStyle.bg)}
      role="group"
      aria-label={map.mapName}
      data-map-card={map.id}
    >
      {/* oxlint-disable-next-line react-doctor/no-static-element-interactions -- double-click is a pointer shortcut for the assign button in this row, which stays the accessible control */}
      <div
        className={cn(
          "grid min-h-14 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 px-3 py-2",
          isAssignmentEnabled && canJoin && "cursor-pointer",
        )}
        onMouseDown={(event) => {
          if (event.detail > 1) event.preventDefault();
        }}
        onDoubleClick={handleRowDoubleClick}
      >
        <div className="col-start-1 row-start-1 flex min-h-5 flex-wrap min-w-0 items-center gap-x-2 gap-y-1">
          <MapCardTitle
            map={map}
            isExpandable={hasPlayersToShow}
            isExpanded={isExpanded}
            onToggle={() => setIsExpanded((expanded) => !expanded)}
          />

          <MapCoverageTimer
            mapId={map.id}
            status={status}
            activeGap={activeGap}
            windowStatus={windowStatus}
          />
        </div>

        <div
          className="col-start-1 row-start-2 mt-1 flex min-h-5 flex-wrap min-w-0 items-center gap-2"
          data-map-assignment-row
        >
          <MapCardStatus status={status} eventEnded={eventEnded} />
          {map.assignedMembers.length > 0 && (
            <MapCardAssignees
              mine={isAssignedToMe}
              policy={policy}
              map={map}
              presenceData={presenceData}
              windowStatus={windowStatus}
            />
          )}
        </div>

        <div
          className="col-start-2 row-span-2 row-start-1 flex shrink-0 items-center gap-1"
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
            onConfirm={() => void runAssignment("assign")}
            map={map}
            memberId={currentMemberId}
            assigned={isAssignedToMe}
          />
        )}
      {isExpanded && playersOnMap.length > 0 && (
        <MapCardPlayers players={playersOnMap} />
      )}
    </div>
  );
};
