import { MapRelief } from "./map-relief";
import { MapCardSelfAssignButton } from "./map-card-self-assign-button";
import { MapCardManageButton } from "./map-card-manage-button";
import { MapCardPlayers } from "./map-card-players";
import { LIST_TILE_INSET_CLASS } from "@lootlog/ui/lib/list-tile";
import { MapCardStatus } from "./map-card-status";
import { useMapAssignment } from "../../hooks/use-map-assignment";
import { MapCardTitle } from "./map-card-title";
import { useState, type MouseEvent } from "react";
import { useTranslation } from "react-i18next";
import { Checkbox } from "@lootlog/ui/components/checkbox";
import { cn } from "cn";
import { useMapSignup } from "../../hooks/use-map-signup";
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
  assignmentCap?: number;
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
  assignmentCap,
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

  const {
    isAssignedToMe,
    isAssignmentEnabled,
    canToggleAssignment,
    assignmentTooltipContent,
  } = useMapSignup({
    map,
    currentMemberId,
    canJoin,
    assignmentCap,
    assignmentDisabled,
    assignmentEnabledAt,
    assignmentDisabledMessage,
  });

  const isActionDisabled = Boolean(pendingAction || actionsDisabled);

  const playersOnMap = presenceData
    ? Array.from(presenceData.values()).flatMap((players) =>
        players.filter((player) => onEventMap(map, player)),
      )
    : [];

  const windowActive = isWindowActive(windowStatus);
  const selectable = canJoin && onSelectedChange !== undefined;

  const hasPlayersToShow = playersOnMap.length > 0;

  const handleRowDoubleClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!canToggleAssignment || isActionDisabled) return;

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
        "@container/map motion-safe:transition-colors",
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
          "flex min-h-14 items-center gap-2 py-2",
          LIST_TILE_INSET_CLASS,
          canToggleAssignment && "cursor-pointer",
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
        <div className="flex min-w-0 flex-1 flex-col gap-1 @min-[42rem]/map:grid @min-[42rem]/map:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @min-[42rem]/map:gap-4 @min-[42rem]/map:items-center">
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
            <MapCardManageButton
              onManage={() => onManageClick?.(map.id)}
              isActionDisabled={isActionDisabled}
              blockedReason={
                isAssignmentEnabled || map.assignedMembers.length > 0
                  ? undefined
                  : assignmentTooltipContent
              }
            />
          )}

          {canJoin && (
            <MapCardSelfAssignButton
              isAssignedToMe={isAssignedToMe}
              pendingAction={pendingAction}
              isActionDisabled={isActionDisabled}
              isAssignDisabled={!canToggleAssignment || isActionDisabled}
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
