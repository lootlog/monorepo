import { describe, expect, test } from "vitest";
import { installTestCanvas } from "@/test/canvas";
import { LightPixels, PixelCoverage } from "./paint";

describe("LightPixels", () => {
  test("adds plots to a cropped layer with the original positions and saturates at full", () => {
    const light = new LightPixels();
    light.reset(8, 19, 4, 3);
    const layer = new Uint8ClampedArray(16);
    layer.set([200, 0, 0, 100]);

    light.add(10.4, 20, [0, 0, 255], 0.4);
    light.add(11, 20.6, [255, 255, 255], 1);
    light.add(11, 21, [255, 255, 255], 1);
    light.add(12, 20, [255, 255, 255], 1);
    light.addInto(layer, 2, 2, 1);

    expect([...layer]).toEqual([
      99, 0, 129, 202, 0, 0, 0, 0, 0, 0, 0, 0, 255, 255, 255, 255,
    ]);
    expect(light.empty).toBe(true);
  });
});

test("keeps soft shading anchored to the map and includes light outside the shaded area", () => {
  const { context } = installTestCanvas().create(10, 4);
  onTestFinished(() => {
    vi.restoreAllMocks();
  });
  const coverage = new PixelCoverage();
  const light = new LightPixels();
  coverage.begin({ ox: 2, oy: -2, w: 10, h: 4 });
  light.reset(2, -2, 10, 4);
  context.fillStyle = "#ff000080";
  context.fillRect(3, 2, 2, 1);
  coverage.includeRect(5, 0, 2, 1);
  light.add(11, 1, [0, 0, 255], 1);

  expect(coverage.finishSoft(context, light)).toEqual({
    left: 3,
    top: 2,
    right: 9,
    bottom: 3,
  });
  expect([...context.getImageData(3, 2, 2, 1).data]).toEqual([
    255, 0, 0, 170, 255, 0, 0, 85,
  ]);
  expect([...context.getImageData(9, 3, 1, 1).data]).toEqual([0, 0, 255, 255]);
});
