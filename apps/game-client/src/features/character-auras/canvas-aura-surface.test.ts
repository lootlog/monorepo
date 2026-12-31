import { ImageData as SkiaImageData } from "@napi-rs/canvas";
import type { ApiEventCallback } from "@lootlog/margonem/api";
import { act, renderHook } from "@testing-library/react";
import { queryKeys } from "@/lib/query-keys";
import { useOthersStore } from "@/store/others.store";
import { useSettingsStore } from "@/store/settings.store";
import { installTestCanvas } from "@/test/canvas";
import { createGuildPreferencesTest } from "@/test/guild-preferences-test";
import {
  setTestRuntimeGame,
  testRuntimeWindow,
} from "@/test/test-runtime-window";
import type { RuntimeDrawable } from "@/lib/margonem-runtime/adapters/renderer-runtime-adapter";
import { canvasAuraRenderer } from "./canvas-aura-surface";
import { useCharacterAuras } from "./hooks/use-character-auras";

const DRAW_EVENT = "call_draw_add_to_renderer";

const TIP_EVENT = "afterCharacterTipUpdate";

const ABOVE_EVERYTHING = 11;

function setGame(othersX: Record<string, number> = {}, ownSprites = false) {
  const canvas = installTestCanvas();
  vi.stubGlobal("ImageData", SkiaImageData);
  const drawables: RuntimeDrawable[] = [];
  const sprites = new Map<number, HTMLCanvasElement>();
  let frameX = 0;
  let frameY = 0;
  const sampled: number[] = [];
  const getOffset = vi.fn(() => [0, 0]);

  const spriteOf = (order: number) => {
    const key = ownSprites ? order : 0;
    let sprite = sprites.get(key);

    if (!sprite) {
      const created = canvas.create(64, 4 * 48);
      created.context.fillStyle = "#fff";

      for (let y = 0; y < 4 * 48; y += 48) {
        created.context.fillRect(8, y + 4, 16, 40);
        created.context.fillRect(40, y + 6, 16, 38);
      }

      sprite = created.canvas;
      sprites.set(key, sprite);
    }

    return sprite;
  };

  const character = (x: number, order: number) => ({
    imgLoaded: true,
    fh: 48,
    getOrder: () => order,
    drawIcon: (context: CanvasRenderingContext2D) => {
      sampled.push(order);
      context.drawImage(
        spriteOf(order),
        frameX,
        frameY,
        32,
        48,
        x,
        100,
        32,
        48,
      );
    },
  });

  const callbacks = new Map<string, ApiEventCallback>();
  const tips = new Map<string, string>();

  testRuntimeWindow.API = {
    addCallbackToEvent: (event: string, callback: ApiEventCallback) => {
      callbacks.set(event, callback);
    },
    removeCallbackFromEvent: (event: string) => {
      callbacks.delete(event);
    },
  };
  testRuntimeWindow.Engine = {
    apiData: {
      CALL_DRAW_ADD_TO_RENDERER: DRAW_EVENT,
      AFTER_CHARACTER_TIP_UPDATE: TIP_EVENT,
    },
    renderer: { add: (drawable: RuntimeDrawable) => drawables.push(drawable) },
    map: { d: { id: 1 }, getOffset },
    hero: { ...character(100, 0), d: { id: 0 } },
    others: {
      getById: (id: string) => ({
        ...character(othersX[id] ?? 100, Number(id)),
        tipUpdate() {
          const update = { object: { d: { id, account: 7 } }, text: "Player" };
          callbacks.get(TIP_EVENT)?.(update);
          tips.set(id, update.text);
        },
      }),
    },
  };

  return {
    canvas,
    tips,
    sampled,
    getOffset,
    walk() {
      frameX = 32;
    },
    face(row: number) {
      frameY = 48 * row;
    },
    playFrame(context: CanvasRenderingContext2D) {
      drawables.length = 0;
      callbacks.get(DRAW_EVENT)?.(undefined);

      for (const drawable of drawables) drawable.draw(context);

      return drawables.length;
    },
    drawnOrders() {
      return [...new Set(drawables.map((d) => Math.round(d.getOrder())))];
    },
    characterOrders() {
      return this.drawnOrders()
        .filter((order) => order < ABOVE_EVERYTHING)
        .toSorted();
    },
  };
}

afterEach(() => {
  canvasAuraRenderer.setTargets(new Map());
  canvasAuraRenderer.setOthersLimit(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete testRuntimeWindow.API;
  delete testRuntimeWindow.Engine;
});

it.each(["map auras", "animations"])(
  "stops another player's aura and clears their cached tip when %s are disabled, then restores both",
  (control) => {
    const game = setGame();
    const { context } = game.canvas.create(800, 600);
    const { wrapper, queryClient } = createGuildPreferencesTest();
    setTestRuntimeGame();
    onTestFinished(() => {
      useOthersStore.getState().clearOthers();
      useSettingsStore.setState(useSettingsStore.getInitialState(), true);
    });
    useOthersStore.getState().replaceOthers({
      "42": {
        accountId: "7",
        characterId: "42",
        icon: "",
        level: 1,
        name: "Player",
        profession: "w",
      },
    });
    queryClient.setQueryData(queryKeys.ownAura(), {
      auras: [],
      canChange: false,
      personalAuraIds: [],
      canGrant: false,
    });
    queryClient.setQueryData(queryKeys.auras(), {
      auras: [
        {
          gameVersion: "pl",
          gameAccountId: "7",
          characterId: "42",
          auraId: "wings",
        },
      ],
    });
    const { setMapAuras, toggleAnimationEffects } = useSettingsStore.getState();
    setMapAuras("all");
    renderHook(useCharacterAuras, { wrapper });
    game.playFrame(context);
    expect(game.drawnOrders()).toEqual([42]);
    expect(game.tips.get("42")).toContain("wings");

    act(() =>
      control === "map auras" ? setMapAuras("off") : toggleAnimationEffects(),
    );
    game.walk();
    expect(game.playFrame(context)).toBe(0);
    expect(game.tips.get("42")).toBe("Player");

    act(() =>
      control === "map auras" ? setMapAuras("all") : toggleAnimationEffects(),
    );
    game.playFrame(context);
    expect(game.drawnOrders()).toEqual([42]);
    expect(game.tips.get("42")).toContain("wings");
  },
);

it("draws the hero's personal Leviathan without general aura access or a map layer", () => {
  const game = setGame();
  const { wrapper, queryClient } = createGuildPreferencesTest();
  setTestRuntimeGame({ hero: { accountId: "7", characterId: "42" } });
  queryClient.setQueryData(queryKeys.auras(), { auras: [] });
  queryClient.setQueryData(queryKeys.ownAura(), {
    auras: [
      {
        gameVersion: "pl",
        gameAccountId: "7",
        characterId: "42",
        auraId: "leviathan",
      },
    ],
    personalAuraIds: ["leviathan"],
    canGrant: false,
    canChange: false,
  });
  renderHook(useCharacterAuras, { wrapper });
  game.playFrame(game.canvas.create(800, 600).context);
  expect(game.drawnOrders()).toEqual([0]);
});

it.each(["kyubi", "bladecourt", "leviathan"] as const)(
  "keeps %s behind a character who turns in place without taking a step",
  (auraId) => {
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const game = setGame();
    const { context } = game.canvas.create(240, 240);
    canvasAuraRenderer.setTargets(new Map([["42", auraId]]));

    const turn = (row: number) => {
      game.face(row);

      for (let i = 0; i < 10; i++) {
        now += 100;
        context.clearRect(0, 0, 240, 240);
        game.playFrame(context);
      }
    };

    const opacity = (x: number) => {
      const { data } = context.getImageData(x, 64, 48, 132);
      let sum = 0;

      for (let i = 3; i < data.length; i += 4) sum += data[i]!;

      return sum;
    };

    const left = 116 - 12 - 48;
    const right = 116 + 12;
    turn(1);
    expect(opacity(right)).toBeGreaterThan(2 * opacity(left));
    turn(2);
    expect(opacity(left)).toBeGreaterThan(2 * opacity(right));
  },
);

it("stops drawing an aura whose drawing keeps failing although its update succeeds", () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const game = setGame();
  const { context } = game.canvas.create(800, 600);
  vi.spyOn(context, "getTransform").mockImplementation(() => {
    throw new Error("context lost");
  });
  canvasAuraRenderer.setTargets(new Map([["42", "storm"]]));

  expect(game.playFrame(context)).toBe(2);

  for (let frame = 0; frame < 200; frame++) game.playFrame(context);

  expect(game.playFrame(context)).toBe(0);
});

it("draws only the auras nearest the hero while others are limited, and all again without the limit", () => {
  const game = setGame({ "1": 600, "2": 140, "3": 300, "4": 700 });
  const { context } = game.canvas.create(800, 600);
  canvasAuraRenderer.setOthersLimit(2);
  canvasAuraRenderer.setTargets(
    new Map([
      ["1", "storm"],
      ["2", "frost"],
      ["3", "divine"],
      ["4", "sovereign"],
    ]),
  );

  vi.stubGlobal("checkBattleWindowActive", () => true);
  expect(game.playFrame(context)).toBe(0);
  expect(game.getOffset).not.toHaveBeenCalled();

  vi.stubGlobal("checkBattleWindowActive", () => false);
  game.playFrame(context);

  expect(game.sampled.toSorted()).toEqual([0, 1, 2, 3, 4]);
  expect(game.characterOrders()).toEqual([2, 3, 4]);

  canvasAuraRenderer.setOthersLimit(null);
  game.playFrame(context);

  expect(game.characterOrders()).toEqual([1, 2, 3, 4]);
});

it("keeps the map lit when an admin arrives and darkens it only under the storm", () => {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const game = setGame({ "7": 400 });
  const { context } = game.canvas.create(800, 600);
  canvasAuraRenderer.setTargets(new Map([["7", "eclipse"]]));

  const playFor = (seconds: number) => {
    for (let t = 0; t < seconds; t += 0.1) {
      now += 100;
      game.playFrame(context);
    }
  };

  playFor(1);

  expect(game.drawnOrders()).not.toContain(ABOVE_EVERYTHING);
  expect(game.characterOrders()).toEqual([7]);

  canvasAuraRenderer.setTargets(new Map([["7", "thunderlord"]]));
  playFor(1);

  expect(game.drawnOrders()).toContain(ABOVE_EVERYTHING);

  canvasAuraRenderer.setTargets(new Map([["7", "timelord"]]));
  playFor(1);

  expect(game.drawnOrders()).toContain(ABOVE_EVERYTHING);
});

it("spreads new silhouettes over frames and keeps a walker's aura shown while its next one waits", () => {
  const game = setGame({ "1": 100, "2": 300, "3": 500 }, true);
  const { context } = game.canvas.create(800, 600);
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => (now += 5));
  canvasAuraRenderer.setTargets(
    new Map([
      ["1", "storm"],
      ["2", "frost"],
      ["3", "divine"],
    ]),
  );

  game.playFrame(context);
  expect(game.drawnOrders()).toHaveLength(1);
  game.playFrame(context);
  expect(game.drawnOrders()).toHaveLength(2);
  game.playFrame(context);
  expect(game.drawnOrders().toSorted()).toEqual([1, 2, 3]);

  game.walk();
  game.playFrame(context);

  expect(game.drawnOrders().toSorted()).toEqual([1, 2, 3]);
});

it("keeps pixel auras on walking characters without reading canvas layers back every tick", () => {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const game = setGame({ "1": 300 });
  const { context } = game.canvas.create(440, 240);
  canvasAuraRenderer.setTargets(
    new Map([
      ["hero", "wings"],
      ["1", "dragon"],
    ]),
  );
  game.playFrame(context);
  const initialReads = game.canvas.readbacks;
  game.walk();

  for (let tick = 0; tick < 30; tick++) {
    now += 100;
    context.clearRect(0, 0, 440, 240);
    game.playFrame(context);
  }

  expect(game.canvas.readbacks).toBe(initialReads);

  for (const x of [100, 300]) {
    const { data } = context.getImageData(x - 48, 48, 128, 144);
    expect(data.some((value, i) => i % 4 === 3 && value > 0)).toBe(true);
  }
});
