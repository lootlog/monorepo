import { useEffect } from "react";
import { auraRuntimeAdapter } from "@/lib/margonem-runtime/adapters/aura-runtime-adapter";
import {
  rendererRuntimeAdapter,
  type RuntimeDrawable,
} from "@/lib/margonem-runtime/adapters/renderer-runtime-adapter";
import {
  getLegacyOtherElement,
  isLegacyTooltipRuntimeAvailable,
} from "@/lib/margonem-runtime/adapters/tooltip-runtime-adapter";
import { refreshActiveOtherTooltip } from "@/lib/margonem-tooltips/patcher";
import { characterTooltipTransforms } from "@/lib/margonem-tooltips/registry";
import { useBattlePanelStore } from "@/store/battle-panel.store";
import { useCharacterTooltipCatchingGuildsStore } from "@/store/character-tooltip-catching-guilds.store";
import { useOthersStore } from "@/store/others.store";
import {
  usePvpDetails,
  usePvpRecordsStore,
  type PvpRecord,
} from "@/store/pvp-records.store";
import {
  markerFor,
  pvpTip,
  setPvpMarker,
  type PvpMarker,
} from "@/lib/pvp-marker";

const paths = new Map<string, Path2D>();

function drawMarkers(
  ctx: CanvasRenderingContext2D,
  markers: ReadonlyMap<string, PvpMarker>,
) {
  const view = auraRuntimeAdapter.getView();

  if (!view) return;
  const [offsetX, offsetY] = view.camera;

  for (const [id, marker] of markers) {
    const bounds = rendererRuntimeAdapter.getCharacterBounds({
      kind: "player",
      id: Number(id),
    });

    if (!bounds) continue;
    const x = Math.round((bounds.left + bounds.right) / 2 - offsetX);
    const y = Math.round(bounds.top - offsetY) - 10;

    if (
      x < -9 ||
      y < -9 ||
      x > ctx.canvas.width + 9 ||
      y > ctx.canvas.height + 9 ||
      !auraRuntimeAdapter.isOtherVisible(id)
    )
      continue;
    let path = paths.get(marker.path);

    if (!path) {
      path = new Path2D(marker.path);
      paths.set(marker.path, path);
    }

    ctx.save();

    try {
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.arc(0, 0, 9, 0, Math.PI * 2);
      ctx.fillStyle = "#121212dc";
      ctx.fill();
      ctx.scale(2 / 3, 2 / 3);
      ctx.translate(-12, -12);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = marker.color;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke(path);
    } finally {
      ctx.restore();
    }
  }
}

function collectMarkers(enabled: boolean) {
  const { pvp } = useBattlePanelStore.getState();
  const records = usePvpRecordsStore.getState().records;
  const next = new Map<string, PvpRecord>();
  const nextMarkers = new Map<string, PvpMarker>();

  if (enabled) {
    for (const id of Object.keys(useOthersStore.getState().othersById)) {
      const record = records.get(Number(id));

      if (!record) continue;

      if (pvp.tooltipEnabled) next.set(id, record);

      if (pvp.mapEnabled) {
        const marker = markerFor(record, pvp.mapIcons);

        if (marker) nextMarkers.set(id, marker);
      }
    }
  }

  return { next, nextMarkers };
}

function installPvpMarkers() {
  let displayed = new Map<string, PvpRecord>();
  let markers = new Map<string, PvpMarker>();
  let stopDrawing: (() => void) | undefined;

  const drawable: RuntimeDrawable = {
    getAlwaysDraw: () => true,
    getOrder: () => rendererRuntimeAdapter.getHighestOrder(),
    draw: (ctx) => drawMarkers(ctx, markers),
  };

  const unregister = characterTooltipTransforms.register(
    ({ currentHtml, character }) => {
      const record = displayed.get(String(character.d.id));

      if (!record) return;

      return (
        currentHtml +
        pvpTip(
          record,
          useCharacterTooltipCatchingGuildsStore.getState().isShiftPressed,
        )
      );
    },
  );

  function updateTips(next: Map<string, PvpRecord>, legacy: boolean) {
    const changed = new Set<string>();

    for (const [id, record] of next)
      if (displayed.get(id) !== record) changed.add(id);

    for (const id of displayed.keys()) if (!next.has(id)) changed.add(id);
    displayed = next;

    if (changed.size) {
      const activeId = String(
        useCharacterTooltipCatchingGuildsStore.getState().activeOther?.d.id,
      );

      if (!legacy) auraRuntimeAdapter.refreshTips(changed, false);

      if (legacy || changed.has(activeId)) refreshActiveOtherTooltip();
    }
  }

  const sync = (clear = false) => {
    const { isBattleCollectionEnabled, pvp } = useBattlePanelStore.getState();

    const enabled =
      !clear &&
      isBattleCollectionEnabled &&
      (pvp.tooltipEnabled || pvp.mapEnabled) &&
      usePvpRecordsStore.getState().records.size > 0;

    if (!enabled && !markers.size && !displayed.size) return;

    const { next, nextMarkers } = collectMarkers(enabled);

    const legacy = isLegacyTooltipRuntimeAvailable();
    updateTips(next, legacy);

    if (legacy) {
      for (const id of new Set([...markers.keys(), ...nextMarkers.keys()])) {
        const element = getLegacyOtherElement(id);

        if (element) setPvpMarker(element, nextMarkers.get(id), true);
      }
    }

    markers = nextMarkers;

    if (!markers.size || legacy) {
      stopDrawing?.();
      stopDrawing = undefined;
    } else {
      stopDrawing ??=
        rendererRuntimeAdapter.subscribeDraw(() =>
          rendererRuntimeAdapter.addDrawable(drawable),
        ) ?? undefined;
    }
  };

  const update = () => sync();

  const unsubscribe = [
    useBattlePanelStore.subscribe(update),
    useOthersStore.subscribe(update),
    usePvpRecordsStore.subscribe(update),
  ];

  sync();

  return () => {
    for (const off of unsubscribe) off();
    unregister();
    sync(true);
  };
}

export function usePvpMarkers() {
  const target = useCharacterTooltipCatchingGuildsStore((state) =>
    state.isShiftPressed ? Number(state.activeOther?.d.id) : 0,
  );

  const enabled = useBattlePanelStore(
    (state) => state.isBattleCollectionEnabled && state.pvp.tooltipEnabled,
  );

  usePvpDetails(enabled && target ? target : null);
  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- synchronizes native character tips and map marks with the current opponents
  useEffect(installPvpMarkers, []);
}
