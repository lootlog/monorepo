import { installTestCanvas } from "@/test/canvas";
import { installLegacyMap } from "@/test/legacy-map";
import { testRuntimeWindow } from "@/test/test-runtime-window";
import type { RuntimeDrawable } from "@/lib/margonem-runtime/adapters/renderer-runtime-adapter";
import { NO_TITLE_TARGETS, titleLabelRenderer } from "./wrapped-title-labels";

const others = (...titled: [characterId: string, title: string][]) => ({
  hero: null,
  others: new Map(titled),
});

const SPRITE = { url: "sprite.png", width: 128, height: 192 };

afterEach(() => {
  titleLabelRenderer()?.setTargets(NO_TITLE_TARGETS);
  delete testRuntimeWindow.API;
  delete testRuntimeWindow.Engine;
  Reflect.deleteProperty(document, "fonts");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("titles on the NI map", () => {
  function setGame() {
    const canvas = installTestCanvas();
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: new EventTarget(),
    });
    const drawables: RuntimeDrawable[] = [];
    let onDraw: (() => void) | null = null;
    let hidden = false;
    let broken: "frame" | "feet" | null = null;
    const hero = { d: { id: 0 }, collider: { box: [84, 202, 116, 250] } };

    testRuntimeWindow.API = {
      addCallbackToEvent: (_event: string, callback: () => void) => {
        onDraw = callback;
      },
      removeCallbackFromEvent: () => {
        onDraw = null;
      },
    };
    testRuntimeWindow.Engine = {
      apiData: { CALL_DRAW_ADD_TO_RENDERER: "draw" },
      renderer: {
        add: (drawable: RuntimeDrawable) => {
          if (broken === "frame") throw new Error("renderer not ready");
          drawables.push(drawable);
        },
      },
      map: { d: { id: 1 }, getOffset: () => [100, 50] },
      hero,
      rajCharacterHide: { checkHideObject: () => hidden },
      others: {
        getById: (id: string) => {
          if (broken === "feet") throw new Error("others not ready");

          return id === "42"
            ? { collider: { box: [284, 102, 316, 150] } }
            : undefined;
        },
      },
    };

    const screen = canvas.create(400, 300);

    return {
      hide() {
        hidden = true;
      },
      breakFor(part: "frame" | "feet", frames: number) {
        broken = part;

        for (let frame = 0; frame < frames; frame += 1) this.inkUnderFeet();
        broken = null;
      },
      inkUnderFeet() {
        screen.context.clearRect(0, 0, 400, 300);
        drawables.length = 0;
        onDraw?.();

        for (const drawable of drawables) drawable.draw(screen.context);

        const { data } = screen.context.getImageData(160, 102, 80, 16);

        return data.some((value, index) => index % 4 === 3 && value > 0);
      },
      inkUnderHero() {
        const { data } = screen.context.getImageData(0, 202, 50, 16);

        return data.some((value, index) => index % 4 === 3 && value > 0);
      },
      inkElsewhere() {
        const { data } = screen.context.getImageData(0, 0, 400, 100);

        return data.some((value, index) => index % 4 === 3 && value > 0);
      },
    };
  }

  it("draws the title under the feet of a titled player and nowhere else", () => {
    const game = setGame();

    titleLabelRenderer()?.setTargets(
      others(["42", "Kosiarka"], ["7", "Syzyf"]),
    );

    expect(game.inkUnderFeet()).toBe(true);
    expect(game.inkElsewhere()).toBe(false);
  });

  it("draws the player's own title under their own character", () => {
    const game = setGame();

    titleLabelRenderer()?.setTargets({ hero: "Syzyf", others: new Map() });

    expect(game.inkUnderFeet()).toBe(false);
    expect(game.inkUnderHero()).toBe(true);
  });

  it("draws nothing for a player the game hides or once no title is left", () => {
    const game = setGame();
    const renderer = titleLabelRenderer();

    renderer?.setTargets(others(["42", "Kosiarka"]));
    game.hide();
    expect(game.inkUnderFeet()).toBe(false);

    renderer?.setTargets(NO_TITLE_TARGETS);
    expect(game.inkUnderFeet()).toBe(false);
  });

  it.each(["frame", "feet"] as const)(
    "draws titles again for the next titled player after a long run of failing %s work stopped them",
    (part) => {
      const game = setGame();
      const renderer = titleLabelRenderer();
      vi.spyOn(console, "warn").mockImplementation(() => undefined);

      renderer?.setTargets(others(["42", "Kosiarka"]));
      game.breakFor(part, 120);
      expect(game.inkUnderFeet()).toBe(false);

      renderer?.setTargets(others(["42", "Kosiarka"], ["7", "Syzyf"]));
      expect(game.inkUnderFeet()).toBe(true);

      expect(() => renderer?.setTargets(NO_TITLE_TARGETS)).not.toThrow();
    },
  );
});

describe("titles on the SI map", () => {
  it("keeps the title on the player and in their tooltip while the game rebuilds both", () => {
    vi.useFakeTimers();
    const map = installLegacyMap();
    const placement = { sprite: SPRITE, rx: 5, ry: 5 };
    map.addOther("42", placement).setAttribute("tip", "<b>Gracz</b>");

    const renderer = titleLabelRenderer();
    renderer?.setTargets(others(["42", "Kosiarka"]));

    const shown = () => document.getElementById("other42");

    expect(shown()?.textContent).toBe("Kosiarka");
    expect(shown()?.getAttribute("tip")).toContain("Kosiarka");

    map.removeOther("42");
    map.addOther("42", placement).setAttribute("tip", "<b>Gracz</b>");
    vi.advanceTimersByTime(1000);
    vi.advanceTimersByTime(1000);

    expect(shown()?.textContent).toBe("Kosiarka");
    expect(shown()?.getAttribute("tip")?.split("Kosiarka")).toHaveLength(2);

    renderer?.setTargets(NO_TITLE_TARGETS);

    expect(shown()?.textContent).toBe("");
    expect(shown()?.getAttribute("tip")).toBe("<b>Gracz</b>");
    map.dispose();
  });
});
