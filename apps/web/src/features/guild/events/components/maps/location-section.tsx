import { DisclosureSection } from "@/components/common/disclosure-section";
import { cn } from "cn";
import type { EventMap } from "@/lib/api/event-types";
import type { PlayerPresence } from "@/lib/gateway-client";
import {
  isWindowActive,
  type WindowStatus,
} from "../../hooks/use-window-status";
import { Checkbox } from "@lootlog/ui/components/checkbox";
import { useTranslation } from "react-i18next";
import type { ReadMapOccupancy } from "../../hooks/queries/use-map-occupancy";
import { MapCard } from "./map-card";
import { getCoveredMapsColorClassName } from "../../utils/get-map-coverage-color-class-name";
import { isMapCovered, type GuardPolicy } from "./map-status";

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
  assignmentCap?: number;
  windowStatus: WindowStatus;
  now: number;
  occupancyOf: ReadMapOccupancy;
  selection: ReadonlySet<string>;
  onSelect: (mapIds: readonly string[], selected: boolean) => void;
  vertical: boolean;
  eventEnded?: boolean;
  onSelfAssignClick?: (mapId: string) => Promise<readonly string[]>;
  onSelfUnassignClick?: (mapId: string) => Promise<readonly string[]>;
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
  assignmentCap,
  windowStatus,
  now,
  occupancyOf,
  selection,
  onSelect,
  vertical,
  eventEnded,
  onSelfAssignClick,
  onSelfUnassignClick,
  onManageClick,
  isUngrouped = false,
}: LocationSectionProps) => {
  const { t } = useTranslation();

  if (maps.length === 0) return null;

  const statuses = maps.map((map) => ({
    map,
    occupancy: occupancyOf(map, policy),
  }));

  const canShowSignup =
    windowStatus !== "NONE" ||
    !assignmentDisabled ||
    assignmentEnabledAt !== null;

  const isJoinable = (map: EventMap) =>
    canJoin && (canShowSignup || map.assignedMembers.length > 0);

  const rows = statuses.map(({ map, occupancy }) => (
    <MapCard
      policy={policy}
      key={map.id}
      map={map}
      occupancy={occupancy}
      now={now}
      selected={selection.has(map.id)}
      onSelectedChange={(mapId, selected) => onSelect([mapId], selected)}
      canManage={canManage && canShowSignup}
      canJoin={isJoinable(map)}
      currentMemberId={currentMemberId}
      presenceData={presenceData}
      actionsDisabled={actionsDisabled}
      assignmentDisabled={assignmentDisabled}
      assignmentEnabledAt={assignmentEnabledAt}
      assignmentDisabledMessage={assignmentDisabledMessage}
      assignmentCap={assignmentCap}
      onSelfAssignClick={onSelfAssignClick}
      onSelfUnassignClick={onSelfUnassignClick}
      onManageClick={onManageClick}
      windowStatus={windowStatus}
      eventEnded={eventEnded}
    />
  ));

  const layout = cn(
    "divide-y divide-border/70",
    vertical
      ? "flex flex-col"
      : "grid grid-cols-1 @2xl/map-list:grid-cols-2 @2xl/map-list:[&>*:nth-child(odd)]:border-r @2xl/map-list:[&>*:nth-child(odd)]:border-border/70",
  );

  if (title === undefined) return <div className={layout}>{rows}</div>;

  const canShowCoverageCount =
    isWindowActive(windowStatus) && presenceData !== undefined;

  const coveredCount = statuses.filter(({ occupancy }) =>
    isMapCovered(occupancy),
  ).length;

  const selectableIds = maps.filter(isJoinable).map((map) => map.id);
  const selectedCount = selectableIds.filter((id) => selection.has(id)).length;
  const allSelected = selectedCount === selectableIds.length;

  return (
    <DisclosureSection
      level="group"
      leading={
        selectableIds.length > 0 && (
          <Checkbox
            aria-label={t("events.maps.selection.location", { name: title })}
            checked={allSelected}
            indeterminate={selectedCount > 0 && !allSelected}
            disabled={actionsDisabled}
            onCheckedChange={(checked) => onSelect(selectableIds, checked)}
          />
        )
      }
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
