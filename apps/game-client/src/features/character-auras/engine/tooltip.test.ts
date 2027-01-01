import { ImageData as SkiaImageData } from "@napi-rs/canvas";
import { installTestCanvas, isCanvasPainted } from "@/test/canvas";
import { auraMark, CharacterAuraTooltip } from "./tooltip";

it("reuses the painted tooltip between aura ticks until the game resizes it", () => {
  vi.useFakeTimers();
  vi.stubGlobal("ImageData", SkiaImageData);
  const surface = installTestCanvas();
  const layer = document.createElement("div");
  const tip = document.createElement("div");
  tip.className = "tip-wrapper";
  tip.innerHTML = auraMark("prism");
  layer.append(tip);
  document.body.append(layer);
  const rect = new DOMRect(100, 100, 200, 140);
  vi.spyOn(tip, "getBoundingClientRect").mockReturnValue(rect);
  const tooltip = new CharacterAuraTooltip(layer);
  onTestFinished(() => {
    tooltip.dispose();
    layer.remove();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  vi.advanceTimersToNextFrame();
  expect(surface.readbacks).toBe(0);

  const canvas = document.querySelector<HTMLCanvasElement>(
    ".ll-aura-tip-canvas",
  );

  const ctx = canvas?.getContext("2d");

  if (!canvas || !ctx) throw new Error("Missing tooltip overlay");
  const corner = () => ctx.getImageData(0, 0, 1, 1).data[3];
  expect(isCanvasPainted(canvas)).toBe(true);
  ctx.fillRect(0, 0, 1, 1);
  rect.x += 8;
  vi.advanceTimersToNextFrame();
  expect(corner()).toBe(255);

  rect.width += 20;
  vi.advanceTimersToNextFrame();
  expect(corner()).toBe(0);
  expect(isCanvasPainted(canvas)).toBe(true);

  ctx.fillRect(0, 0, 1, 1);
  vi.advanceTimersByTime(100);
  expect(corner()).toBe(0);
  expect(isCanvasPainted(canvas)).toBe(true);
});
