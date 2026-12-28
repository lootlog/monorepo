import { ImageData as SkiaImageData } from "@napi-rs/canvas";
import { installTestCanvas } from "@/test/canvas";
import { installLegacyMap, installLegacySprites } from "@/test/legacy-map";
import { HERO_AURA_KEY } from "./character-aura-renderer";
import { CharacterAuraTooltip } from "./engine/tooltip";
import { legacyAuraRenderer } from "./legacy-aura-surface";

let map: ReturnType<typeof installLegacyMap>;

let canvas: ReturnType<typeof installTestCanvas>;

let pendingFrame: FrameRequestCallback | null = null;

let now = 0;

const AURA_TICK_MS = 100;

const FRAME_MS = 16;

function playFrame(elapsed = AURA_TICK_MS): void {
  now += elapsed;
  const frame = pendingFrame;
  pendingFrame = null;
  frame?.(now);
}

function painted(layer: HTMLCanvasElement): boolean {
  const context = layer.getContext("2d");

  if (!context || layer.width === 0) return false;
  const { data } = context.getImageData(0, 0, layer.width, layer.height);

  return data.some((value, index) => index % 4 === 3 && value > 0);
}

beforeEach(() => {
  canvas = installTestCanvas();
  vi.stubGlobal("ImageData", SkiaImageData);
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    pendingFrame = callback;

    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {
    pendingFrame = null;
  });

  const sprite = canvas.create(128, 192);
  sprite.context.fillStyle = "#fff";
  sprite.context.fillRect(8, 4, 16, 40);
  const url = sprite.canvas.toDataURL();
  installLegacySprites([{ url, width: 128, height: 192 }]);
  map = installLegacyMap();
  map.addOther("42", {
    sprite: { url, width: 128, height: 192 },
    rx: 5,
    ry: 5,
  });
});

afterEach(() => {
  legacyAuraRenderer.setTargets(new Map());
  map.dispose();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("paints an SI player's aura under and over them until they leave the map", () => {
  const element = document.getElementById("other42");
  legacyAuraRenderer.setTargets(new Map([["42", "storm"]]));

  for (let frame = 0; frame < 5; frame++) playFrame();

  const back = element?.previousSibling;
  const front = element?.nextSibling;

  if (
    !(back instanceof HTMLCanvasElement) ||
    !(front instanceof HTMLCanvasElement)
  ) {
    throw new Error("The aura layers are not beside the player");
  }

  expect(painted(back)).toBe(true);

  map.removeOther("42");
  playFrame();

  expect(map.base.querySelector("canvas")).toBeNull();
});

it("stops its frame loop once no character wears an aura", () => {
  legacyAuraRenderer.setTargets(new Map([["42", "storm"]]));
  playFrame();
  legacyAuraRenderer.setTargets(new Map());

  expect(pendingFrame).toBeNull();
  expect(map.base.querySelector("canvas")).toBeNull();
});

function installLegacyTip() {
  const tip = document.createElement("div");
  map.base.append(tip);
  vi.spyOn(tip, "getBoundingClientRect").mockReturnValue(
    new DOMRect(30, 30, 96, 44),
  );

  return (target: HTMLElement | null) =>
    vi.stubGlobal("Tip", { tip: [tip], target: target ? [target] : null });
}

function tipLayer(): HTMLCanvasElement {
  const layer = document.body.querySelector(":scope > canvas");

  if (!(layer instanceof HTMLCanvasElement))
    throw new Error("Missing SI tip overlay");

  return layer;
}

it("isolates an unavailable canvas on an open SI tip and recovers on the next hover", () => {
  const setTarget = installLegacyTip();
  const other = document.getElementById("other42");
  setTarget(other);
  const overlay = new CharacterAuraTooltip("legacy");
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.mocked(HTMLCanvasElement.prototype.getContext).mockReturnValueOnce(null);

  try {
    overlay.setLegacyTargets({
      byCharacter: new Map([["42", "cranes"]]),
      byKey: new Map([["7:42", "cranes"]]),
    });
    playFrame();
    expect(pendingFrame).toBeNull();
    expect(tipLayer().hidden).toBe(true);
    other?.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    playFrame();
    expect(painted(tipLayer())).toBe(true);
  } finally {
    overlay.dispose();
  }
});

it("follows the owner of the reused SI tip and stops when the game hides it without a mouseout", () => {
  const setTarget = installLegacyTip();

  const hero = map.addHero({
    sprite: { url: "blob:hero", width: 128, height: 192 },
    rx: 1,
    ry: 1,
  });

  const other = document.getElementById("other42");

  setTarget(other);
  const overlay = new CharacterAuraTooltip("legacy");

  const byCharacter = new Map([
    [HERO_AURA_KEY, "stormwolf"],
    ["42", "cranes"],
  ] as const);

  try {
    overlay.setLegacyTargets({
      byCharacter,
      byKey: new Map([["8:42", "cranes"]]),
    });
    expect(pendingFrame).toBeNull();
    overlay.setLegacyTargets({
      byCharacter,
      byKey: new Map([["7:42", "cranes"]]),
    });
    playFrame();
    const layer = tipLayer();
    expect(painted(layer)).toBe(true);

    setTarget(null);
    playFrame();
    expect(pendingFrame).toBeNull();
    expect(layer.hidden).toBe(true);

    setTarget(hero);
    hero.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    playFrame();
    expect(layer.hidden).toBe(false);
    setTarget(map.base);
    map.base.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    expect(layer.hidden).toBe(true);
    expect(pendingFrame).toBeNull();
  } finally {
    overlay.dispose();
  }

  setTarget(other);
  window.dispatchEvent(new MouseEvent("mouseover"));
  expect(pendingFrame).toBeNull();
});

function showAura(id: "storm" | "stormwolf") {
  const element = document.getElementById("other42");
  legacyAuraRenderer.setTargets(new Map([["42", id]]));

  for (let frame = 0; frame < 5; frame++) playFrame();

  const back = element?.previousSibling;

  if (!element || !(back instanceof HTMLCanvasElement)) {
    throw new Error("The aura layer is not beside the player");
  }

  const context = back.getContext("2d");

  if (!context) throw new Error("Missing SI aura canvas");

  return { element, back, context };
}

it("repaints an SI aura between its ticks only once the player moves", () => {
  const { element, back, context } = showAura("storm");

  const cornerMarkSurvives = () =>
    context.getImageData(0, 0, 1, 1).data[3] === 255;

  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillRect(0, 0, 1, 1);

  playFrame(FRAME_MS);
  playFrame(FRAME_MS);

  expect(cornerMarkSurvives()).toBe(true);

  element.style.left = `${Number.parseFloat(element.style.left) + 4}px`;
  playFrame(FRAME_MS);

  expect(cornerMarkSurvives()).toBe(false);
  expect(painted(back)).toBe(true);
});

it("keeps the wolf moving between SI aura ticks when its player stops", () => {
  const { element, back, context } = showAura("stormwolf");
  const start = Number.parseFloat(element.style.top);

  for (let step = 1; step <= 4; step++) {
    element.style.top = `${start + 8 * step}px`;
    playFrame();
  }

  const wolfPixels = () =>
    context.getImageData(0, 0, back.width / 2 - 16, back.height).data;

  let previous = wolfPixels();

  for (let frame = 0; frame < 2; frame++) {
    playFrame(3 * FRAME_MS);
    const current = wolfPixels();
    expect(current.some((value, i) => value !== previous[i])).toBe(true);
    previous = current;
  }
});
