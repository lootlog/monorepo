import { useState } from "react";
import { getFixedT } from "@/i18n/translation";
import { sortByEventRoute } from "@lootlog/domain/event-route";
import type { PatrolSnapshot } from "@lootlog/protocol/realtime";
import { useEventPreferences, useEventRoute } from "./event-preferences";
import type { EventPin } from "./event-selection";
import { RouteControls } from "./route-controls";

const t = getFixedT("events");

export function PatrolCircuit({
  areas,
  current,
  target,
  guildId,
  name,
}: {
  areas: { mapId: number; mapName: string }[];
  current: typeof PatrolSnapshot.Type;
  target: EventPin | undefined;
  guildId: string;
  name: string;
}) {
  const { values } = useEventPreferences();
  const route = useEventRoute(guildId, target?.heroId ?? name, target?.eventId);
  const [byAge, setByAge] = useState(false);

  const visits = new Map(
    current.visits?.map((visit) => [visit.mapId, visit.at]),
  );

  const ordered = sortByEventRoute(areas, route.maps, (area) => area.mapId);

  const locations = byAge
    ? ordered.sort(
        (a, b) => (visits.get(a.mapId) ?? 0) - (visits.get(b.mapId) ?? 0),
      )
    : ordered;

  const ids = locations.map((item) => item.mapId);
  const age = (stamp: number) => Math.floor((current.at - stamp) / 60000);

  if (!values.showProgress || !areas.length) return null;

  return (
    <>
      {current.circuitAt && (
        <div>{t("lastCircuit", { minutes: age(current.circuitAt) })}</div>
      )}
      <details>
        <summary>{t("route")}</summary>
        {current.visits && (
          <label className="ll:flex ll:gap-1">
            <input
              type="checkbox"
              checked={byAge}
              onChange={(event) => setByAge(event.currentTarget.checked)}
            />
            {t("sortByAge")}
          </label>
        )}
        {locations.map((area) => {
          const at = visits.get(area.mapId);

          return (
            <div key={area.mapId}>
              {area.mapName} ·{" "}
              {at ? t("lastSeen", { minutes: age(at) }) : t("noVisit")}
              {!target && !byAge && values.editRoute && (
                <RouteControls
                  label={area.mapName}
                  id={area.mapId}
                  ids={ids}
                  save={route.saveMaps}
                />
              )}
            </div>
          );
        })}
      </details>
    </>
  );
}
