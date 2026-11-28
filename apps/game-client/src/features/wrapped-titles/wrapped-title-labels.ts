import { auraRuntimeAdapter } from "@/lib/margonem-runtime/adapters/aura-runtime-adapter";
import { legacyAuraRuntimeAdapter } from "@/lib/margonem-runtime/adapters/legacy-aura-runtime-adapter";
import { legacyTitleLabelRuntimeAdapter } from "@/lib/margonem-runtime/adapters/legacy-title-label-runtime-adapter";
import {
  rendererRuntimeAdapter,
  type RuntimeDrawable,
} from "@/lib/margonem-runtime/adapters/renderer-runtime-adapter";
import { TITLE_TIP_MARKER, titleTipLine } from "./wrapped-title-tip";

export const HERO_TITLE_KEY = "hero";

const otherIdOf = (characterKey: string) =>
  characterKey === HERO_TITLE_KEY ? null : characterKey;

export type TitleLabelRenderer = {
  setTargets: (titlesByCharacterId: ReadonlyMap<string, string>) => void;
};

const FONT = "bold 11px Arimo, Arial, sans-serif";

const PLATE_HEIGHT = 16;

const PLATE_PADDING = 5;

const FEET_GAP = 2;

const plates = new Map<string, HTMLCanvasElement>();

function plateOf(title: string): HTMLCanvasElement {
  const cached = plates.get(title);

  if (cached) return cached;
  const plate = document.createElement("canvas");
  const context = plate.getContext("2d");

  if (context) {
    context.font = FONT;
    plate.width =
      Math.ceil(context.measureText(title).width) + PLATE_PADDING * 2;
    plate.height = PLATE_HEIGHT;
    context.fillStyle = "rgba(21,15,13,.8)";
    context.beginPath();
    context.roundRect(0, 0, plate.width, plate.height, 3);
    context.fill();
    context.font = FONT;
    context.textBaseline = "middle";
    context.fillStyle = "#f3d98b";
    context.fillText(title, PLATE_PADDING, PLATE_HEIGHT / 2 + 0.5);
  }

  plates.set(title, plate);

  return plate;
}

function createCanvasTitleLabels(): TitleLabelRenderer {
  const feet = { x: 0, y: 0 };
  let characterIds: readonly string[] = [];
  let titles: readonly string[] = [];
  let unsubscribe: (() => void) | null = null;

  const drawable: RuntimeDrawable = {
    getAlwaysDraw: () => true,
    getOrder: () => rendererRuntimeAdapter.getHighestOrder() + 1,
    draw(context) {
      const view = auraRuntimeAdapter.getView();

      if (!view) return;

      for (let index = 0; index < characterIds.length; index += 1) {
        const characterId = characterIds[index];
        const title = titles[index];

        if (
          characterId === undefined ||
          title === undefined ||
          !auraRuntimeAdapter.readFeet(
            otherIdOf(characterId),
            view.camera,
            feet,
          )
        ) {
          continue;
        }

        const plate = plateOf(title);

        if (plate.width === 0) continue;

        context.drawImage(
          plate,
          Math.round(feet.x - plate.width / 2),
          Math.round(feet.y + FEET_GAP),
        );
      }
    },
  };

  const addDrawable = () => rendererRuntimeAdapter.addDrawable(drawable);

  return {
    setTargets(titlesByCharacterId) {
      characterIds = [...titlesByCharacterId.keys()];
      titles = [...titlesByCharacterId.values()];

      if (characterIds.length === 0) {
        unsubscribe?.();
        unsubscribe = null;
      } else {
        unsubscribe ??= rendererRuntimeAdapter.subscribeDraw(addDrawable);
      }
    },
  };
}

const LEGACY_SYNC_INTERVAL_MS = 1000;

function createLegacyTitleLabels(): TitleLabelRenderer {
  const labels = new Map<string, { element: HTMLElement; line: string }>();
  let targets: ReadonlyMap<string, string> = new Map();
  let timer: ReturnType<typeof setInterval> | null = null;

  const release = (characterId: string) => {
    const label = labels.get(characterId);

    if (!label) return;
    label.element.remove();
    legacyTitleLabelRuntimeAdapter.removeTipLine(
      otherIdOf(characterId),
      label.line,
    );
    labels.delete(characterId);
  };

  const sync = () => {
    for (const [characterId, title] of targets) {
      let label = labels.get(characterId);
      const line = titleTipLine(title);

      if (label && label.line !== line) {
        release(characterId);
        label = undefined;
      }

      if (!label) {
        label = {
          element: legacyTitleLabelRuntimeAdapter.createLabel(),
          line,
        };
        label.element.textContent = title;
        labels.set(characterId, label);
      }

      legacyTitleLabelRuntimeAdapter.placeLabel(
        otherIdOf(characterId),
        label.element,
      );
      legacyTitleLabelRuntimeAdapter.ensureTipLine(
        otherIdOf(characterId),
        TITLE_TIP_MARKER,
        line,
      );
    }
  };

  return {
    setTargets(titlesByCharacterId) {
      targets = titlesByCharacterId;

      for (const characterId of labels.keys()) {
        if (!targets.has(characterId)) release(characterId);
      }

      if (targets.size === 0) {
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
