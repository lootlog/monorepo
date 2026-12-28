import { auraRuntimeAdapter } from "./aura-runtime-adapter";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("reads the facing of an animated NI outfit from the full frame in water", () => {
  const sprite = document.createElement("canvas");
  sprite.width = 160;
  sprite.height = 720;
  vi.stubGlobal("Engine", {
    hero: {
      imgLoaded: true,
      fh: 60,
      d: { dir: 2 },
      drawIcon(context: CanvasRenderingContext2D) {
        context.drawImage(sprite, 80, 540, 40, 60, 100, 130, 40, 60);
        context.drawImage(sprite, 80, 540, 40, 44, 100, 130, 40, 44);
      },
    },
  });

  expect(auraRuntimeAdapter.getHero()).toMatchObject({
    facing: "left",
    frame: { sy: 540, sh: 60 },
    feetHeight: 60,
  });
});
