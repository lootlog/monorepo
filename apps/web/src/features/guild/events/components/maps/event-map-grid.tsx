import { partition } from "es-toolkit/array";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { LocationSection } from "./location-section";
import { MapPin } from "lucide-react";

import { canJoinEvent, canManageAssignments } from "../../utils/event-access";

import type { EventMap, EventMapLocation } from "@/lib/api/event-types";
import type { PlayerPresence } from "@/lib/gateway-client";
import type { WindowStatus } from "../../hooks/use-window-status";
import type { useSelfAssignment } from "../../hooks/mutations/use-self-assignment";
import type { ReadMapOccupancy } from "../../hooks/queries/use-map-occupancy";
import { useAssignmentCountdown } from "../../hooks/utils/use-assignment-countdown";
import { MapSelectionBar } from "./map-selection-bar";

import { EmptyState } from "@lootlog/ui/components/empty-state";

import type { GuardPolicy } from "./map-status";
import type { AccessPolicy } from "@lootlog/domain/access-policy";

interface EventMapGridProps {
  accessPolicy?: AccessPolicy;
  policy?: GuardPolicy;
  locations?: EventMapLocation[];
  maps: EventMap[];
  actions: Pick<ReturnType<typeof useSelfAssignment>, "assign" | "leave">;
  now: number;
  occupancyOf: ReadMapOccupancy;
  onManageClick?: (mapId: string) => void;
  currentMemberId?: number;
  presenceData?: Map<string, PlayerPresence[]>;
  actionsDisabled?: boolean;
  assignmentDisabled?: boolean;
  assignmentEnabledAt?: number | null;
  assignmentDisabledMessage?: string | null;
  assignmentCap?: number;
  windowStatus?: WindowStatus;
  fillEmpty?: boolean;
  vertical?: boolean;
  eventEnded?: boolean;
}

export const EventMapGrid = ({
  accessPolicy,
  locations = [],
  policy,
  maps,
  actions,
  now,
  occupancyOf,
  onManageClick,
  currentMemberId,
  presenceData,
  actionsDisabled,
  assignmentDisabled = false,
  assignmentEnabledAt,
  assignmentDisabledMessage,
  assignmentCap,
  windowStatus = "OPEN",
  fillEmpty = false,
  vertical = false,
  eventEnded = false,
}: EventMapGridProps) => {
  const { t } = useTranslation();
  const [selection, setSelection] = useState<ReadonlySet<string>>(new Set());

  const [bulkAction, setBulkAction] = useState<"assign" | "unassign" | null>(
    null,
  );

  const { isEnabled: canAssign } = useAssignmentCountdown(
    assignmentDisabled,
    assignmentEnabledAt,
  );

  const canManage =
    !eventEnded &&
    policy?.guardMode !== "AUTOMATIC" &&
    canManageAssignments(accessPolicy) &&
    !!onManageClick;

  const canJoin =
    !eventEnded &&
    policy?.guardMode !== "AUTOMATIC" &&
    canJoinEvent(accessPolicy);

  const allMaps = [...locations.flatMap((location) => location.maps), ...maps];

  const selected = canJoin
    ? allMaps.filter((map) => selection.has(map.id))
    : [];

  const [mine, others] = partition(selected, (map) =>
    map.assignedMembers.some((member) => member.id === currentMemberId),
  );

  const select = (mapIds: readonly string[], isSelected: boolean) =>
    setSelection((current) =>
      isSelected
        ? new Set([...current, ...mapIds])
        : new Set([...current].filter((id) => !mapIds.includes(id))),
    );

  const changeSelected = async (action: "assign" | "unassign") => {
    setBulkAction(action);

    const failed = await (action === "assign"
      ? actions.assign(others.map((map) => map.id))
      : actions.leave(mine.map((map) => map.id)));

    setBulkAction(null);
    setSelection(new Set(failed));
  };

  if (allMaps.length === 0) {
    return (
      <EmptyState
        fill={fillEmpty}
        compact={!fillEmpty}
        scene="map"
        icon={MapPin}
        title={t("events.maps.noMaps")}
      />
    );
  }

  const common = {
    policy,
    canManage,
    canJoin,
    currentMemberId,
    presenceData,
    actionsDisabled: actionsDisabled || bulkAction !== null,
    assignmentDisabled,
    assignmentEnabledAt,
    assignmentDisabledMessage,
    assignmentCap,
    windowStatus,
    now,
    occupancyOf,
    selection,
    onSelect: select,
    vertical,
    eventEnded,
    onSelfAssignClick: (mapId: string) => actions.assign([mapId]),
    onSelfUnassignClick: (mapId: string) => actions.leave([mapId]),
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
      <MapSelectionBar
        selectedCount={selected.length}
        joinableCount={others.length}
        leavableCount={mine.length}
        joinDisabled={!canAssign || actionsDisabled === true}
        pendingAction={bulkAction}
        onJoin={() => void changeSelected("assign")}
        onLeave={() => void changeSelected("unassign")}
        onClear={() => setSelection(new Set())}
      />
    </div>
  );
};
