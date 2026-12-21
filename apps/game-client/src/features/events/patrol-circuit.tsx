import { useState } from "react";
import { getFixedT } from "@/i18n/translation";

import type { PatrolView } from "./event-patrol";
import { useEventPreferences, useEventRoute } from "./event-preferences";
import { RouteControls } from "./route-controls";

const t = getFixedT("events");

export function PatrolCircuit({
  areas,
  current,
  guildId,
  name,
}: {
  areas: { mapId: number; mapName: string }[];
  current: PatrolView;
  guildId: string;
  name: string;
}) {
  const { values } = useEventPreferences();
  const route = useEventRoute(guildId, name);
  const [byAge, setByAge] = useState(false);

  const { visits } = current;

  const locations = byAge
    ? areas.toSorted(
        (a, b) => (visits.get(a.mapId) ?? 0) - (visits.get(b.mapId) ?? 0),
      )
    : areas;

  const ids = locations.map((item) => item.mapId);
  const age = (stamp: number) => Math.floor((current.at - stamp) / 60000);

  if (!areas.length) return <p>{t("noMaps")}</p>;

  return (
    <div className="ll:min-h-0 ll:flex-1 ll:overflow-y-auto ll:px-2 ll:py-1">
      <strong>{name}</strong>
      {current.at > 0 && (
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
          <div
            className="ll:flex ll:min-h-[27px] ll:items-center ll:gap-1 ll:border-b ll:border-border"
            key={area.mapId}
          >
            <span
              className="ll:min-w-0 ll:flex-1 ll:truncate"
              title={area.mapName}
            >
              {area.mapName}
            </span>
            <span className="ll:text-[11px] ll:text-muted-foreground">
              {at ? t("lastSeen", { minutes: age(at) }) : t("noVisit")}
            </span>
            {!byAge && values.editRoute && (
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
    </div>
  );
}
