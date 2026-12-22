import { ChevronRight } from "lucide-react";
import { useState } from "react";
import { cn } from "cn";
import type { EventMap } from "@/lib/api/event-types";
import type { PlayerPresence } from "@/lib/gateway-client";
import {
  isWindowActive,
  type WindowStatus,
} from "../../hooks/use-window-status";
import type { CoverageGapResponseDto as CoverageGap } from "@lootlog/client/main";
import { MapCard } from "./map-card";
import { getCoveredMapsColorClassName } from "../../utils/get-map-coverage-color-class-name";
import { type GuardPolicy, getMapStatus, STATUS_STYLES } from "./map-status";

interface LocationSectionProps {
  policy?: GuardPolicy;
  title?: string;
  maps: EventMap[];
  canManage: boolean;
  canJoin: boolean;
  currentMemberId?: number;
  presenceData?: Map<string, PlayerPresence[]>;
  actionsDisabled?: boolean;
  assignmentDisabled: boolean;
  assignmentEnabledAt?: number | null;
  assignmentDisabledMessage?: string | null;
  windowStatus: WindowStatus;
  activeGapsMap?: Map<string, CoverageGap>;
  vertical: boolean;
  onSelfAssignClick?: (mapId: string) => void | Promise<void>;
  onSelfUnassignClick?: (mapId: string) => void | Promise<void>;
  onManageClick?: (mapId: string) => void;
  defaultExpanded?: boolean;
  isUngrouped?: boolean;
}

export const LocationSection = ({
  title,
  policy,
  maps,
  canManage,
  canJoin,
  currentMemberId,
  presenceData,
  actionsDisabled,
  assignmentDisabled,
  assignmentEnabledAt = null,
  assignmentDisabledMessage,
  windowStatus,
  activeGapsMap,
  vertical,
  onSelfAssignClick,
  onSelfUnassignClick,
  onManageClick,
  defaultExpanded = true,
  isUngrouped = false,
}: LocationSectionProps) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  if (maps.length === 0) return null;

  const statuses = maps.map((map) => ({
    map,
    status: getMapStatus(map, presenceData, policy),
  }));

  const canShowSignup =
    windowStatus !== "NONE" ||
    !assignmentDisabled ||
    assignmentEnabledAt !== null;

  const rows = statuses.map(({ map, status }) => {
    const style = STATUS_STYLES[status];

    return (
      <MapCard
        policy={policy}
        key={map.id}
        map={map}
        status={status}
        style={style}
        canManage={canManage && canShowSignup}
        canJoin={canJoin && (canShowSignup || map.assignedMembers.length > 0)}
        currentMemberId={currentMemberId}
        presenceData={presenceData}
        actionsDisabled={actionsDisabled}
        assignmentDisabled={assignmentDisabled}
        assignmentEnabledAt={assignmentEnabledAt}
        assignmentDisabledMessage={assignmentDisabledMessage}
        onSelfAssignClick={onSelfAssignClick}
        onSelfUnassignClick={onSelfUnassignClick}
        onManageClick={onManageClick}
        windowStatus={windowStatus}
        activeGap={activeGapsMap?.get(map.id)}
      />
    );
  });

  const layout = cn(
    "divide-y divide-border/70",
    vertical
      ? "flex flex-col"
      : "grid grid-cols-1 @2xl/map-list:grid-cols-2 @2xl/map-list:[&>*:nth-child(odd)]:border-r @2xl/map-list:[&>*:nth-child(odd)]:border-border/70",
  );

  if (title === undefined) return <div className={layout}>{rows}</div>;

  const canShowCoverageCount =
    isWindowActive(windowStatus) && presenceData !== undefined;

  const coveredCount = canShowCoverageCount
    ? statuses.filter(({ status }) => status === "ASSIGNED_PRESENT").length
    : 0;

  const handleExpandedChange = () => {
    setIsExpanded((currentExpanded) => !currentExpanded);
  };

  return (
    <div
      data-map-location={title}
      className="border-b border-border last:border-b-0"
    >
      <button
        type="button"
        onClick={handleExpandedChange}
        aria-expanded={isExpanded}
        className={cn(
          "focus-ring-inset flex min-h-10 w-full cursor-pointer items-center gap-2 bg-muted/20 px-3 text-left text-sm font-medium transition-colors hover:bg-muted/40",
          isUngrouped && "text-muted-foreground",
        )}
      >
        <ChevronRight
          aria-hidden
          className={cn(
            "size-4 shrink-0 transition-[rotate] duration-200 ease-emphasized motion-reduce:transition-none",
            isExpanded && "rotate-90",
          )}
        />
        <span className="truncate">{title}</span>
        <span className="ml-auto tabular-nums text-xs text-muted-foreground shrink-0">
          {canShowCoverageCount ? (
            <span
              className={getCoveredMapsColorClassName(
                coveredCount,
                maps.length,
              )}
            >
              {coveredCount}/{maps.length}
            </span>
          ) : (
            `(${maps.length})`
          )}
        </span>
      </button>
      <div
        hidden={!isExpanded}
        data-map-location-content={title}
        className={cn(layout, !isExpanded && "hidden")}
      >
        {rows}
      </div>
    </div>
  );
};
