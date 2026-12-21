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
import { useGuildPermissions } from "@/hooks/api/use-guild-permissions";

interface EventMapGridProps {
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
}

export const EventMapGrid = ({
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
}: EventMapGridProps) => {
  const { t } = useTranslation();
  const { data: accessPolicy } = useGuildPermissions();

  const canManage =
    policy?.guardMode !== "AUTOMATIC" &&
    canManageAssignments(accessPolicy) &&
    !!onManageClick;

  const canJoin =
    policy?.guardMode !== "AUTOMATIC" && canJoinEvent(accessPolicy);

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
    onSelfAssignClick,
    onSelfUnassignClick,
    onManageClick,
  };

  if (!locations.length) return <LocationSection maps={maps} {...common} />;

  return (
    <div className="flex flex-col">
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
          title={t("events.locations.noLocation")}
          maps={maps}
          isUngrouped
        />
      )}
    </div>
  );
};
