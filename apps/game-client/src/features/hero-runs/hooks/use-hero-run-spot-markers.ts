import { useEffect } from "react";
import {
  getMapCanvasCoordinate,
  getMiniMapCanvasCoordinate,
  rendererRuntimeAdapter as renderer,
  type RuntimeDrawable,
} from "@/lib/margonem-runtime/adapters/renderer-runtime-adapter";
import { useHeroRunProgressStore } from "../hero-run-progress.store";
import { useHeroRunsStore } from "../hero-runs.store";
import type { SpawnSpot } from "../spot-check";

const MARKER_COLOR = "#ffe16b";

const drawSpots = (
  context: CanvasRenderingContext2D,
  spots: readonly SpawnSpot[],
  {
    tile,
    left,
    top,
    mini,
  }: { tile: number; left: number; top: number; mini: boolean },
) => {
  const coordinate = mini ? getMiniMapCanvasCoordinate : getMapCanvasCoordinate;
  const radius = mini ? Math.max(3, tile) : tile * 0.36;
  context.save();

  try {
    context.strokeStyle = MARKER_COLOR;
    context.lineWidth = 2;
    context.beginPath();

    for (const [x = 0, y = 0] of spots) {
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
};

export const useHeroRunSpotMarkers = () => {
  const showSpots = useHeroRunsStore((state) => state.showSpots);
  const mapId = useHeroRunProgressStore((state) => state.mapId);
  const unseen = useHeroRunProgressStore((state) => state.unseen);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- draws the unchecked spawn spots through the game's own renderer
  useEffect(() => {
    if (!showSpots || mapId === undefined || unseen.length === 0) return;

    const drawable: RuntimeDrawable = {
      getAlwaysDraw: () => true,
      getOrder: () => renderer.getHighestOrder(),
      draw: (context) => {
        const map = renderer.getMapGeometry();

        if (!map?.offset || map.id !== mapId) return;
        drawSpots(context, unseen, {
          tile: map.tileSize,
          left: map.offset[0],
          top: map.offset[1],
          mini: false,
        });
      },
    };

    return (
      renderer.subscribeDraw(() => {
        if (document.hidden || renderer.getMapGeometry()?.id !== mapId) return;
        renderer.addDrawable(drawable);
        const mini = renderer.getHandheldMiniMap();

        if (mini?.context && mini.margin && mini.normalSize)
          drawSpots(mini.context, unseen, {
            tile: mini.normalSize,
            left: mini.margin.left,
            top: mini.margin.top,
            mini: true,
          });
      }) ?? undefined
    );
  }, [showSpots, mapId, unseen]);
};
