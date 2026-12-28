import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import {
  observeRuntimeMessages,
  showRuntimeMessage,
} from "./legacy-ui-runtime-adapter";
import {
  renderRuntimeMessage,
  testRuntimeWindow,
} from "@/test/test-runtime-window";

afterEach(() => {
  delete testRuntimeWindow.message;
});

describe("game messages", () => {
  it("tracks messages arriving and disappearing in both game layers only while the preview is mounted", async () => {
    const layer = document.createElement("div");
    layer.className = "mAlert-layer";
    const standard = document.createElement("div");
    standard.className = "big-messages";
    const light = document.createElement("div");
    light.className = "big-messages-light-mode";
    layer.append(standard, light);
    document.body.append(layer);
    onTestFinished(() => layer.remove());

    let visible = "";
    standard.textContent = "first";

    const stop = observeRuntimeMessages(document.body, (boxes) => {
      visible = boxes.map((box) => box.textContent).join("");
    });

    expect(visible).toBe("first");
    standard.replaceChildren();
    light.append("second");
    await Promise.resolve();
    expect(visible).toBe("second");
    light.replaceChildren();
    await Promise.resolve();
    expect(visible).toBe("");
    stop?.();
    standard.append("after closing");
    await Promise.resolve();
    expect(visible).toBe("");
  });

  it("shows player-chosen names literally instead of as markup or BB codes", () => {
    const text = `Ukryto <img src=x onerror="alert(1)"> [b]Klan[/b] & 'co'`;
    let shown: ReturnType<typeof renderRuntimeMessage> | undefined;
    testRuntimeWindow.message = (raw) => {
      shown = renderRuntimeMessage(raw);
    };

    showRuntimeMessage(text);

    expect(shown?.decoded).not.toMatch(/[<>[\]]/);
    expect(shown?.rendered.querySelector("img")).toBeNull();
    expect(shown?.rendered.body.textContent).toBe(text);
  });

  it("drops a message the game cannot show yet without breaking the caller", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    testRuntimeWindow.message = () => {
      throw new TypeError("Engine.interface is undefined");
    };

    expect(() => showRuntimeMessage("Zapisano")).not.toThrow();
  });
});
