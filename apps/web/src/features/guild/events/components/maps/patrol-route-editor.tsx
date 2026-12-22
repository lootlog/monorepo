import { Button } from "@lootlog/ui/components/button";
import { useTranslation } from "react-i18next";
import { eventSpotId, type EventRoute } from "@lootlog/domain/event-route";
import type { WorldMapObservation } from "@lootlog/client/main";
import { PatrolRouteList } from "./patrol-route-list";

type Props = {
  route: EventRoute;
  save: (route: EventRoute) => void;
  reset: () => void;
  areas?: WorldMapObservation[];
  ordered: { mapName: string; mapId: number }[];
  active?: WorldMapObservation;
  select: (id: number) => void;
};

export function PatrolRouteEditor({
  route,
  save,
  reset,
  areas,
  ordered,
  active,
  select,
}: Props) {
  const { t } = useTranslation();

  const maps = ordered.map((map) => ({
    id: map.mapId,
    label: map.mapName,
    disabled: !areas?.some((area) => area.mapId === map.mapId),
  }));

  const points = active?.spawns.flatMap((spawn) =>
    spawn.pos.flatMap(([x, y]) =>
      x !== undefined && y !== undefined
        ? [{ id: eventSpotId(x, y), label: x + ", " + y }]
        : [],
    ),
  );

  return (
    <details className="@container border-t px-3 py-2 text-sm">
      <summary className="focus-ring cursor-pointer py-1 font-medium">
        {t("events.atlas.route")}
      </summary>
      <p className="py-2 text-xs text-muted-foreground">
        {t("events.atlas.local")}
      </p>
      <div className="mb-2 grid gap-3 @lg:grid-cols-2">
        <PatrolRouteList
          items={maps}
          title={t("events.atlas.maps")}
          selected={active?.mapId}
          onOrder={(ids) => {
            if (active) select(active.mapId);
            save({ ...route, maps: ids });
          }}
          onSelect={select}
        />
        {active && points && (
          <PatrolRouteList
            items={points}
            title={t("events.atlas.checkpoints", { map: active.name })}
            onOrder={(ids) =>
              save({
                ...route,
                points: { ...route.points, [active.mapId]: ids },
              })
            }
          />
        )}
      </div>
      <Button type="button" variant="outline" size="sm" onClick={reset}>
        {t("events.atlas.reset")}
      </Button>
    </details>
  );
}
