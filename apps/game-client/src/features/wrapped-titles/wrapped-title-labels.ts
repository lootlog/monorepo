import { auraRuntimeAdapter } from "@/lib/margonem-runtime/adapters/aura-runtime-adapter";
import { legacyAuraRuntimeAdapter } from "@/lib/margonem-runtime/adapters/legacy-aura-runtime-adapter";
import { legacyTitleLabelRuntimeAdapter } from "@/lib/margonem-runtime/adapters/legacy-title-label-runtime-adapter";
import {
  rendererRuntimeAdapter,
  type RuntimeDrawable,
} from "@/lib/margonem-runtime/adapters/renderer-runtime-adapter";
import { TITLE_PLATE, TITLE_PLATE_LABEL_STYLE } from "./wrapped-title-plate";
import { TITLE_TIP_MARKER, titleTipLine } from "./wrapped-title-tip";

export type TitleTargets = {
  hero: string | null;
  others: ReadonlyMap<string, string>;
};

export const NO_TITLE_TARGETS: TitleTargets = { hero: null, others: new Map() };

export type TitleLabelRenderer = {
  setTargets: (targets: TitleTargets) => void;
};

const isEmpty = (targets: TitleTargets) =>
  targets.hero === null && targets.others.size === 0;

function sameTargets(current: TitleTargets, next: TitleTargets): boolean {
  if (current.hero !== next.hero || current.others.size !== next.others.size) {
    return false;
  }

  for (const [characterId, title] of current.others) {
    if (next.others.get(characterId) !== title) return false;
  }

  return true;
}

const plates = new Map<string, HTMLCanvasElement | null>();

function createPlate(title: string): HTMLCanvasElement | null {
  const plate = document.createElement("canvas");
  const context = plate.getContext("2d");

  if (!context) return null;
  context.font = TITLE_PLATE.font;
  plate.width =
    Math.ceil(context.measureText(title).width) + TITLE_PLATE.paddingX * 2;
  plate.height = TITLE_PLATE.height;
  context.fillStyle = TITLE_PLATE.background;
  context.beginPath();
  context.roundRect(0, 0, plate.width, plate.height, TITLE_PLATE.radius);
  context.fill();
  context.font = TITLE_PLATE.font;
  context.textBaseline = "middle";
  context.fillStyle = TITLE_PLATE.color;
  context.fillText(title, TITLE_PLATE.paddingX, TITLE_PLATE.height / 2 + 0.5);

  return plate;
}

function plateOf(title: string): HTMLCanvasElement | null {
  let plate = plates.get(title);

  if (plate === undefined) {
    plate = createPlate(title);
    plates.set(title, plate);
  }

  return plate;
}

const forgetPlates = () => plates.clear();

function createCanvasTitleLabels(): TitleLabelRenderer {
  const feet = { x: 0, y: 0 };
  let targets = NO_TITLE_TARGETS;
  let otherIds: readonly string[] = [];
  let otherTitles: readonly string[] = [];
  let unsubscribe: (() => void) | null = null;

  const drawPlate = (
    context: CanvasRenderingContext2D,
    otherId: string | null,
    title: string,
    camera: readonly [number, number],
  ) => {
    if (!auraRuntimeAdapter.readFeet(otherId, camera, feet)) return;
    const plate = plateOf(title);

    if (!plate) return;

    context.drawImage(
      plate,
      Math.round(feet.x - plate.width / 2),
      Math.round(feet.y + TITLE_PLATE.gap),
    );
  };

  const draw = (context: CanvasRenderingContext2D) => {
    const view = auraRuntimeAdapter.getView();

    if (!view) return;

    if (targets.hero !== null) {
      drawPlate(context, null, targets.hero, view.camera);
    }

    for (let index = 0; index < otherIds.length; index += 1) {
      const otherId = otherIds[index];
      const title = otherTitles[index];

      if (otherId !== undefined && title !== undefined) {
        drawPlate(context, otherId, title, view.camera);
      }
    }
  };

  const stop = () => {
    unsubscribe?.();
    unsubscribe = null;
    document.fonts.removeEventListener("loadingdone", forgetPlates);
  };

  const start = () => {
    const drawable: RuntimeDrawable = {
      draw,
      getAlwaysDraw: () => true,
      getOrder: () => rendererRuntimeAdapter.getHighestOrder() + 1,
      onDisabled: stop,
    };

    document.fonts.addEventListener("loadingdone", forgetPlates);
    unsubscribe = rendererRuntimeAdapter.subscribeDraw(
      () => rendererRuntimeAdapter.addDrawable(drawable),
      stop,
    );
  };

  return {
    setTargets(next) {
      if (sameTargets(targets, next)) return;
      targets = next;
      otherIds = [...next.others.keys()];
      otherTitles = [...next.others.values()];

      if (isEmpty(next)) {
        stop();
        forgetPlates();
      } else if (!unsubscribe) start();
    },
  };
}

const LEGACY_SYNC_INTERVAL_MS = 1000;

type LegacyLabel = { element: HTMLElement; line: string };

function releaseLegacyLabel(otherId: string | null, label: LegacyLabel): void {
  label.element.remove();
  legacyTitleLabelRuntimeAdapter.removeTipLine(otherId, label.line);
}

function syncLegacyLabel(
  otherId: string | null,
  title: string,
  current: LegacyLabel | null,
): LegacyLabel {
  const line = titleTipLine(title);
  let label = current;

  if (label && label.line !== line) {
    releaseLegacyLabel(otherId, label);
    label = null;
  }

  if (!label) {
    label = {
      element: legacyTitleLabelRuntimeAdapter.createLabel(
        TITLE_PLATE_LABEL_STYLE,
      ),
      line,
    };
    label.element.textContent = title;
  }

  legacyTitleLabelRuntimeAdapter.placeLabel(otherId, label.element);
  legacyTitleLabelRuntimeAdapter.ensureTipLine(otherId, TITLE_TIP_MARKER, line);

  return label;
}

function createLegacyTitleLabels(): TitleLabelRenderer {
  const otherLabels = new Map<string, LegacyLabel>();
  let heroLabel: LegacyLabel | null = null;
  let targets = NO_TITLE_TARGETS;
  let timer: ReturnType<typeof setInterval> | null = null;

  const sync = () => {
    if (targets.hero !== null) {
      heroLabel = syncLegacyLabel(null, targets.hero, heroLabel);
    }

    for (const [otherId, title] of targets.others) {
      otherLabels.set(
        otherId,
        syncLegacyLabel(otherId, title, otherLabels.get(otherId) ?? null),
      );
    }
  };

  return {
    setTargets(next) {
      targets = next;

      if (heroLabel && next.hero === null) {
        releaseLegacyLabel(null, heroLabel);
        heroLabel = null;
      }

      for (const [otherId, label] of otherLabels) {
        if (next.others.has(otherId)) continue;
        releaseLegacyLabel(otherId, label);
        otherLabels.delete(otherId);
      }

      if (isEmpty(next)) {
        if (timer !== null) clearInterval(timer);
        timer = null;

        return;
      }

      sync();
      timer ??= setInterval(sync, LEGACY_SYNC_INTERVAL_MS);
    },
  };
}

let canvasTitleLabels: TitleLabelRenderer | null = null;

let legacyTitleLabels: TitleLabelRenderer | null = null;

export function titleLabelRenderer(): TitleLabelRenderer | null {
  if (rendererRuntimeAdapter.isAvailable()) {
    canvasTitleLabels ??= createCanvasTitleLabels();

    return canvasTitleLabels;
  }

  if (legacyAuraRuntimeAdapter.isAvailable()) {
    legacyTitleLabels ??= createLegacyTitleLabels();

    return legacyTitleLabels;
  }

  return null;
}
