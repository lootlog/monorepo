import { DisclosureSection } from "@/components/common/disclosure-section";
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
  eventEnded?: boolean;
  onSelfAssignClick?: (mapId: string) => void | Promise<void>;
  onSelfUnassignClick?: (mapId: string) => void | Promise<void>;
  onManageClick?: (mapId: string) => void;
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
  eventEnded,
  onSelfAssignClick,
  onSelfUnassignClick,
  onManageClick,
  isUngrouped = false,
}: LocationSectionProps) => {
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
        eventEnded={eventEnded}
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

  return (
    <DisclosureSection
      level="group"
      title={
        <span className={cn(isUngrouped && "text-muted-foreground")}>
          {title}
        </span>
      }
      count={
        canShowCoverageCount ? (
          <span
            className={getCoveredMapsColorClassName(coveredCount, maps.length)}
          >
            {coveredCount}/{maps.length}
          </span>
        ) : (
          maps.length
        )
      }
      defaultOpen
      keepMounted
    >
      <div className={cn(layout, "border-b border-border")}>{rows}</div>
    </DisclosureSection>
  );
};
