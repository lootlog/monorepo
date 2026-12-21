import { Schema } from "effect";
import { useLocalStorage } from "@lootlog/ui/hooks/use-local-storage";
import {
  eventSpotId,
  sortByEventRoute,
  type EventRoute,
} from "@lootlog/domain/event-route";
import type { WorldMapObservation } from "@lootlog/client/main";
import type { EventHeroNpc, EventMap } from "@/lib/api/event-types";

const Order = Schema.mutable(Schema.Array(Schema.Int));

const Route = Schema.Struct({
  maps: Order,
  points: Schema.Record(Schema.String, Order),
});

function targetSpawns(
  area: WorldMapObservation,
  hero: EventHeroNpc,
  route: EventRoute,
  overrides: EventMap["spotOverrides"],
) {
  const spawns = overrides
    ? [
        {
          name: hero.npcName,
          lvl: hero.npcLvl ?? 1,
          kind: hero.npcType ?? "HERO",
          pos: overrides,
        },
      ]
    : area.spawns.filter(
        (s) =>
          s.name === hero.npcName &&
          (hero.npcLvl === null ||
            hero.npcLvl === undefined ||
            s.lvl === hero.npcLvl) &&
          (!hero.npcType || s.kind === hero.npcType),
      );

  const points = new Map<number, number[]>();

  for (const spawn of spawns)
    for (const position of spawn.pos) {
      const [x, y] = position;

      if (x !== undefined && y !== undefined)
        points.set(eventSpotId(x, y), position);
    }

  const first = spawns[0];

  if (!first) return [];

  const pos = sortByEventRoute(
    [...points.keys()],
    route.points[area.mapId] ?? [],
    (id) => id,
  ).flatMap((id) => {
    const point = points.get(id);

    return point ? [point] : [];
  });

  return [{ ...first, pos }];
}

export function usePatrolRoute(
  key: string,
  hero: EventHeroNpc,
  maps: EventMap[],
  selected: number | undefined,
  data?: WorldMapObservation[],
) {
  const [route, save, reset] = useLocalStorage<EventRoute>(
    key,
    { maps: [], points: {} },
    Route,
  );

  const geometry = new Map(data?.map((area) => [area.mapId, area]));

  const ordered = sortByEventRoute(maps, route.maps, (map) => map.mapId);

  const areas =
    data &&
    ordered.map((map) => {
      const area = geometry.get(map.mapId) ?? {
        mapId: map.mapId,
        name: map.mapName,
        width: 1024,
        height: 1024,
        file: "",
        gateways: [],
        spawns: [],
      };

      return {
        ...area,
        spawns: targetSpawns(area, hero, route, map.spotOverrides),
      };
    });

  const area = areas?.find((item) => item.mapId === selected) ?? areas?.[0];

  return { route, save, reset, areas, area, ordered };
}
