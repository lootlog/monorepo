import { useTranslation } from "react-i18next";
import { MapPin, ChevronRight } from "lucide-react";
import { useState } from "react";
import { canJoinEvent, canManageEvent } from "../../utils/event-access";
import { cn } from "cn";
import type { EventMap, EventMapLocation } from "@/lib/api/event-types";
import type { PlayerPresence } from "@/lib/gateway-client";
import {
  isWindowActive,
  type WindowStatus,
} from "../../hooks/use-window-status";
import type { CoverageGapResponseDto as CoverageGap } from "@lootlog/client/main";
import { MapCard } from "./map-card";
import { EmptyState } from "@lootlog/ui/components/empty-state";
import { getCoveredMapsColorClassName } from "../../utils/get-map-coverage-color-class-name";
import { getMapStatus, STATUS_STYLES } from "./map-status";
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";

interface EventMapGridProps {
  locations?: EventMapLocation[];
  maps: EventMap[];
  onSelfAssignClick?: (mapId: string) => void | Promise<void>;
  onSelfUnassignClick?: (mapId: string) => void | Promise<void>;
  onManageClick?: (mapId: string) => void;
  currentMemberId?: number;
  presenceData?: Map<string, PlayerPresence[]>;
  actionsDisabled?: boolean;
  assignmentDisabled?: boolean;
  assignmentEnabledAt?: number | null;
  assignmentDisabledMessage?: string | null;
  windowStatus?: WindowStatus;
  activeGapsMap?: Map<string, CoverageGap>;
  vertical?: boolean;
}

interface LocationSectionProps {
  title: string;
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

const LocationSection = ({
  title,
  maps,
  canManage,
  canJoin,
  currentMemberId,
  presenceData,
  actionsDisabled,
  assignmentDisabled,
  assignmentEnabledAt,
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

  const canShowCoverageCount =
    isWindowActive(windowStatus) && presenceData !== undefined;

  const coveredCount = canShowCoverageCount
    ? maps.filter(
        (map) => getMapStatus(map, presenceData) === "ASSIGNED_PRESENT",
      ).length
    : 0;

  const handleExpandedChange = () => {
    setIsExpanded((currentExpanded) => !currentExpanded);
  };

  return (
    <div
      data-map-location={title}
      className={cn(
        "border-b border-border/70 last:border-b-0",
        isUngrouped && "text-muted-foreground",
      )}
    >
      <button
        type="button"
        onClick={handleExpandedChange}
        aria-expanded={isExpanded}
        className={cn(
          "flex min-h-10 w-full cursor-pointer items-center gap-2 bg-muted/20 px-3 text-left text-sm font-medium transition-colors hover:bg-muted/40",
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
        <span className="ml-auto text-xs text-muted-foreground shrink-0">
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
        className={cn(
          "divide-y divide-border/70",
          vertical
            ? "flex flex-col"
            : "grid grid-cols-1 sm:grid-cols-2 sm:[&>*:nth-child(odd)]:border-r sm:[&>*:nth-child(odd)]:border-border/70",
          !isExpanded && "hidden",
        )}
      >
        {maps.map((map) => {
          const status = getMapStatus(map, presenceData);
          const style = STATUS_STYLES[status];

          return (
            <MapCard
              key={map.id}
              map={map}
              status={status}
              style={style}
              canManage={canManage}
              canJoin={canJoin}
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
        })}
      </div>
    </div>
  );
};

export const EventMapGrid = ({
  locations = [],
  maps,
  onSelfAssignClick,
  onSelfUnassignClick,
  onManageClick,
  currentMemberId,
  presenceData,
  actionsDisabled,
  assignmentDisabled = false,
  assignmentEnabledAt,
  assignmentDisabledMessage,
  windowStatus = "OPEN",
  activeGapsMap,
  vertical = false,
}: EventMapGridProps) => {
  const { t } = useTranslation();
  const { data: accessPolicy } = useGuildPermissions();

  const canManage = canManageEvent(accessPolicy);
  const canJoin = canJoinEvent(accessPolicy);

  const totalMaps =
    locations.reduce((sum, location) => sum + location.maps.length, 0) +
    maps.length;

  if (totalMaps === 0) {
    return <EmptyState compact icon={MapPin} title={t("events.maps.noMaps")} />;
  }

  if (locations.length === 0 && maps.length > 0) {
    return (
      <div
        className={
          vertical
            ? "flex flex-col divide-y divide-border/70"
            : "grid grid-cols-1 divide-y divide-border/70 sm:grid-cols-2 sm:[&>*:nth-child(odd)]:border-r sm:[&>*:nth-child(odd)]:border-border/70"
        }
      >
        {maps.map((map) => {
          const status = getMapStatus(map, presenceData);
          const style = STATUS_STYLES[status];

          return (
            <MapCard
              key={map.id}
              map={map}
              status={status}
              style={style}
              canManage={canManage}
              canJoin={canJoin}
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
        })}
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {locations.map((location) => (
        <LocationSection
          key={location.id}
          title={location.name}
          maps={location.maps}
          canManage={canManage}
          canJoin={canJoin}
          currentMemberId={currentMemberId}
          presenceData={presenceData}
          actionsDisabled={actionsDisabled}
          assignmentDisabled={assignmentDisabled}
          assignmentEnabledAt={assignmentEnabledAt}
          assignmentDisabledMessage={assignmentDisabledMessage}
          windowStatus={windowStatus}
          activeGapsMap={activeGapsMap}
          vertical={vertical}
          onSelfAssignClick={onSelfAssignClick}
          onSelfUnassignClick={onSelfUnassignClick}
          onManageClick={onManageClick}
        />
      ))}
      {maps.length > 0 && (
        <LocationSection
          title={t("events.locations.noLocation")}
          maps={maps}
          canManage={canManage}
          canJoin={canJoin}
          currentMemberId={currentMemberId}
          presenceData={presenceData}
          actionsDisabled={actionsDisabled}
          assignmentDisabled={assignmentDisabled}
          assignmentEnabledAt={assignmentEnabledAt}
          windowStatus={windowStatus}
          activeGapsMap={activeGapsMap}
          vertical={vertical}
          onSelfAssignClick={onSelfAssignClick}
          onSelfUnassignClick={onSelfUnassignClick}
          onManageClick={onManageClick}
          isUngrouped
        />
      )}
    </div>
  );
};
