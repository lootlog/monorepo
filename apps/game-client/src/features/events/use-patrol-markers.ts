import { eventSpotId } from "@lootlog/domain/event-route";
import { useEffect } from "react";
import {
  getMapCanvasCoordinate,
  getMiniMapCanvasCoordinate,
  rendererRuntimeAdapter as renderer,
  type RuntimeDrawable,
} from "@/lib/margonem-runtime/adapters/renderer-runtime-adapter";
import { useEventPreferences } from "./event-preferences";

type Point = readonly [number, number];

function drawSpots(
  context: CanvasRenderingContext2D,
  spots: readonly Point[],
  tile: number,
  left: number,
  top: number,
  mini: boolean,
) {
  const coordinate = mini ? getMiniMapCanvasCoordinate : getMapCanvasCoordinate;
  const radius = mini ? Math.max(3, tile) : tile * 0.36;
  context.save();

  try {
    context.strokeStyle = "#ffe16b";
    context.lineWidth = 2;
    context.beginPath();

    for (const [x, y] of spots) {
      const cx = coordinate(x, tile, left);
      const cy = coordinate(y, tile, top);

      if (
        cx < -radius ||
        cy < -radius ||
        cx > context.canvas.width + radius ||
        cy > context.canvas.height + radius
      )
        continue;
      context.moveTo(cx + radius, cy);
      context.arc(cx, cy, radius, 0, Math.PI * 2);
    }

    context.stroke();
  } finally {
    context.restore();
  }
}

export function usePatrolMarkers(
  enabled: boolean,
  mapId: number,
  spots: readonly Point[],
  checked: ReadonlyMap<number | undefined, object>,
) {
  const {
    values: { inWorld, minimap },
  } = useEventPreferences();

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- draw only unchecked spots through the native game renderer while a patrol is visible
  useEffect(() => {
    if (!enabled || (!inWorld && !minimap) || !spots.length) return;
    const pending = spots.filter(([x, y]) => !checked.has(eventSpotId(x, y)));

    if (!pending.length) return;

    const drawable: RuntimeDrawable = {
      getAlwaysDraw: () => true,
      getOrder: () => renderer.getHighestOrder(),
      draw: (context) => {
        const map = renderer.getMapGeometry();

        if (!map?.offset || map.id !== mapId) return;
        drawSpots(
          context,
          pending,
          map.tileSize,
          map.offset[0],
          map.offset[1],
          false,
        );
      },
    };

    return (
      renderer.subscribeDraw(() => {
        if (document.hidden || renderer.getMapGeometry()?.id !== mapId) return;

        if (inWorld) renderer.addDrawable(drawable);

        if (!minimap) return;
        const mini = renderer.getHandheldMiniMap();

        if (mini?.context && mini.margin && mini.normalSize)
          drawSpots(
            mini.context,
            pending,
            mini.normalSize,
            mini.margin.left,
            mini.margin.top,
            true,
          );
      }) ?? undefined
    );
  }, [enabled, inWorld, minimap, mapId, spots, checked]);
}
