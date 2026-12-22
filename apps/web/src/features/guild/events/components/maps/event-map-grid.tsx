import { useTranslation } from "react-i18next";
import { LocationSection } from "./location-section";
import { MapPin } from "lucide-react";

import { canJoinEvent, canManageAssignments } from "../../utils/event-access";

import type { EventMap, EventMapLocation } from "@/lib/api/event-types";
import type { PlayerPresence } from "@/lib/gateway-client";
import type { WindowStatus } from "../../hooks/use-window-status";
import type { CoverageGapResponseDto as CoverageGap } from "@lootlog/client/main";

import { EmptyState } from "@lootlog/ui/components/empty-state";

import type { GuardPolicy } from "./map-status";
import type { AccessPolicy } from "@lootlog/domain/access-policy";

interface EventMapGridProps {
  accessPolicy?: AccessPolicy;
  policy?: GuardPolicy;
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
  eventEnded?: boolean;
}

export const EventMapGrid = ({
  accessPolicy,
  locations = [],
  policy,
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
  eventEnded = false,
}: EventMapGridProps) => {
  const { t } = useTranslation();

  const canManage =
    !eventEnded &&
    policy?.guardMode !== "AUTOMATIC" &&
    canManageAssignments(accessPolicy) &&
    !!onManageClick;

  const canJoin =
    !eventEnded &&
    policy?.guardMode !== "AUTOMATIC" &&
    canJoinEvent(accessPolicy);

  const totalMaps =
    locations.reduce((sum, location) => sum + location.maps.length, 0) +
    maps.length;

  if (totalMaps === 0) {
    return <EmptyState compact icon={MapPin} title={t("events.maps.noMaps")} />;
  }

  const common = {
    policy,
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
    eventEnded,
    onSelfAssignClick,
    onSelfUnassignClick,
    onManageClick,
  };

  return (
    <div className="@container/map-list flex flex-col">
      {locations.map((location) => (
        <LocationSection
          {...common}
          key={location.id}
          title={location.name}
          maps={location.maps}
        />
      ))}
      {maps.length > 0 && (
        <LocationSection
          {...common}
          title={
            locations.length ? t("events.locations.noLocation") : undefined
          }
          maps={maps}
          isUngrouped
        />
      )}
    </div>
  );
};
