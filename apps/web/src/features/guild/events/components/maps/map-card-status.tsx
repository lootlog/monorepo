import { useTranslation } from "react-i18next";
import type { EventMap } from "@/lib/api/event-types";
import type { PlayerPresence } from "@/lib/gateway-client";
import {
  isWindowActive,
  type WindowStatus,
} from "../../hooks/use-window-status";
import { MapCardAssignees } from "./map-card-assignees";
import { MapOccupancyLabel } from "./map-occupancy-label";
import type { GuardPolicy, MapOccupancy } from "./map-status";

type MapCardStatusProps = {
  map: EventMap;
  mine: boolean;
  policy?: GuardPolicy;
  occupancy: MapOccupancy;
  now: number;
  presenceData?: Map<string, PlayerPresence[]>;
  windowStatus: WindowStatus;
  eventEnded?: boolean;
};

export function MapCardStatus({
  map,
  mine,
  policy,
  occupancy,
  now,
  presenceData,
  windowStatus,
  eventEnded,
}: MapCardStatusProps) {
  const { t } = useTranslation();
  const windowActive = isWindowActive(windowStatus);
  const signedUp = map.assignedMembers.length > 0;
  const missesSignups = !signedUp && policy?.guardMode !== "AUTOMATIC";

  return (
    <div className="flex min-h-5 min-w-0 flex-wrap items-center gap-2">
      {windowActive && !eventEnded && (
        <MapOccupancyLabel
          occupancy={occupancy}
          now={now}
          signedUp={signedUp}
        />
      )}
      {!windowActive && !eventEnded && missesSignups && (
        <span className="text-xs text-muted-foreground">
          {t("events.occupancy.noSignups")}
        </span>
      )}
      {signedUp && (
        <MapCardAssignees
          mine={mine}
          policy={policy}
          map={map}
          presenceData={presenceData}
          windowStatus={windowStatus}
        />
      )}
    </div>
  );
}
