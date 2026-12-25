// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { installFakeGameChat } from "@/test/game-chat-runtime";
import { appendRuntimeSystemChatMessage } from "./game-chat-runtime-adapter";

describe("game chat system messages", () => {
  it("shows organization text literally even though the game renders system messages as HTML and BB codes", () => {
    const { messages } = installFakeGameChat();

    appendRuntimeSystemChatMessage(
      "lootlog-1",
      `Zbiórka <img src=x onerror="alert(1)">\n[b]Tytan[/b] & 'Klan'`,
    );

    const [rendered] = messages.values();
    expect(rendered?.querySelector("img")).toBeNull();
    expect(rendered?.textContent).not.toMatch(/[<>[\]&]/);
    expect(rendered?.textContent).toContain("Zbiórka");
    expect(rendered?.textContent).toContain("Tytan");
  });

  it("adds a message id only once", () => {
    const { messages } = installFakeGameChat();

    appendRuntimeSystemChatMessage("lootlog-1", "Pierwsza wersja");
    appendRuntimeSystemChatMessage("lootlog-1", "Pierwsza wersja");

    expect(messages.size).toBe(1);
  });

  it("leaves the game untouched when its chat is unavailable or throws", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);

    expect(() =>
      appendRuntimeSystemChatMessage("lootlog-1", "Ogłoszenie"),
    ).not.toThrow();

    Object.assign(window, {
      getEngine: () => {
        throw new TypeError("Engine is not ready");
      },
    });

    try {
      expect(() =>
        appendRuntimeSystemChatMessage("lootlog-1", "Ogłoszenie"),
      ).not.toThrow();
    } finally {
      Reflect.deleteProperty(window, "getEngine");
    }
  });
});
