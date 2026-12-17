import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Other } from "@lootlog/margonem/others";
import {
  getOtherCatchingGuildsTarget,
  useCharacterTooltipCatchingGuildsStore,
} from "@/store/character-tooltip-catching-guilds.store";
import { useOnlineCharacterOwnersStore } from "@/store/online-character-owners.store";
import { useSettingsStore } from "@/store/settings.store";
import { useGameStore } from "@/store/game.store";
import { characterTooltipTransforms } from "@/lib/margonem-tooltips/registry";

import { createCatchingGuildsHttp } from "@/test/catching-guilds-http";
import * as tooltipPatcher from "@/lib/margonem-tooltips/patcher";

const fixedNow = new Date("2026-12-01T12:00:00.000Z");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(fixedNow);
});

afterEach(() => {
  vi.useRealTimers();
});

let endpoint: ReturnType<typeof createCatchingGuildsHttp>;

const refreshActiveOtherTooltip = vi.spyOn(
  tooltipPatcher,
  "refreshActiveOtherTooltip",
);

import { useCharacterTooltipCatchingGuilds } from "./use-character-tooltip-catching-guilds";

function createOther(): Other {
  const other = {
    d: {
      account: 9822301,
      icon: "other.gif",
      id: "617",
      lvl: 300,
      nick: "Other",
      prof: "w",
    },
    tipUpdate: vi.fn<() => void>(),
  };

  return other;
}

function setOnlineOwner(characterId = "617"): void {
  useOnlineCharacterOwnersStore.getState().setPresenceResponse({
    "player-discord": [
      {
        discordId: "player-discord",
        isAfk: false,
        player: {
          accountId: "9822301",
          characterId,
          icon: "other.gif",
          lvl: 300,
          name: "Other",
          prof: "w",
          world: "tempest",
        },
      },
    ],
  });
}

describe("useCharacterTooltipCatchingGuilds", () => {
  beforeEach(() => {
    characterTooltipTransforms.clear();
    useCharacterTooltipCatchingGuildsStore.getState().clear();
    useOnlineCharacterOwnersStore.getState().clearOwners();
    useSettingsStore.setState({
      guildIdByCharId: { "hero-1": "guild-1" },
    });
    useGameStore.getState().replaceGame({
      hero: {
        accountId: "1",
        characterId: "hero-1",
        currentHp: 1,
        icon: "hero.gif",
        level: 300,
        maxHp: 1,
        name: "Hero",
        profession: "w",
        stasis: false,
        x: 1,
        y: 2,
      },
      gameVersion: "pl",
      interface: "ni",
      map: { id: 1, name: "Map", visibility: 30 },
      world: "tempest",
    });
    Object.defineProperty(window, "Engine", {
      configurable: true,
      value: { hero: { d: { id: "hero-1" } } },
    });
    endpoint = createCatchingGuildsHttp();
    refreshActiveOtherTooltip.mockClear();
  });

  it("fetches catching guilds on shift for the active other and caches the result", async () => {
    endpoint.mockResolvedValue({
      players: [
        {
          userId: "player-discord",
          accountId: "9822301",
          characterId: "617",
          guilds: [{ id: "guild-1", name: "Alpha" }],
        },
      ],
    });

    renderHook(() => useCharacterTooltipCatchingGuilds());

    const other = createOther();
    act(() => {
      setOnlineOwner();
      useCharacterTooltipCatchingGuildsStore.getState().setActiveOther(other);
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift" }));
    });

    await waitFor(() => {
      expect(endpoint).toHaveBeenCalledWith(
        {
          players: [
            {
              userId: "player-discord",
              accountId: "9822301",
              characterId: "617",
            },
          ],
        },
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      );
    });
    await waitFor(() => {
      expect(
        useCharacterTooltipCatchingGuildsStore.getState().entriesByKey[
          "9822301:617"
        ]?.status,
      ).toBe("success");
    });

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keyup", { key: "Shift" }));
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift" }));
    });

    expect(endpoint).toHaveBeenCalledOnce();
  });

  it("stores an error state when the request fails", async () => {
    endpoint.mockRejectedValue(new Error("broken"));

    renderHook(() => useCharacterTooltipCatchingGuilds());

    act(() => {
      setOnlineOwner();
      useCharacterTooltipCatchingGuildsStore
        .getState()
        .setActiveOther(createOther());
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift" }));
    });

    await waitFor(() => {
      expect(
        useCharacterTooltipCatchingGuildsStore.getState().entriesByKey[
          "9822301:617"
        ]?.status,
      ).toBe("error");
    });
  });

  it("fetches again when the same other object points at a different character", async () => {
    endpoint.mockResolvedValueOnce({
      players: [
        {
          userId: "player-discord",
          accountId: "9822301",
          characterId: "617",
          guilds: [{ id: "guild-1", name: "Alpha" }],
        },
      ],
    });
    endpoint.mockResolvedValueOnce({
      players: [
        {
          userId: "player-discord",
          accountId: "9822301",
          characterId: "30016",
          guilds: [{ id: "guild-2", name: "Beta" }],
        },
      ],
    });

    renderHook(() => useCharacterTooltipCatchingGuilds());

    const other = createOther();
    act(() => {
      setOnlineOwner();
      useCharacterTooltipCatchingGuildsStore.getState().setActiveOther(other);
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift" }));
    });

    await waitFor(() => {
      expect(endpoint.mock.calls[0]?.[0]).toEqual({
        players: [
          {
            userId: "player-discord",
            accountId: "9822301",
            characterId: "617",
          },
        ],
      });
    });

    act(() => {
      other.d.id = "30016";
      setOnlineOwner("30016");
      useCharacterTooltipCatchingGuildsStore.getState().setActiveOther(other);
    });

    await waitFor(() => {
      expect(endpoint.mock.calls[1]?.[0]).toEqual({
        players: [
          {
            userId: "player-discord",
            accountId: "9822301",
            characterId: "30016",
          },
        ],
      });
    });
    expect(endpoint).toHaveBeenCalledTimes(2);
  });

  it("does not fetch when the active other has no online owner", () => {
    renderHook(() => useCharacterTooltipCatchingGuilds());

    act(() => {
      useCharacterTooltipCatchingGuildsStore
        .getState()
        .setActiveOther(createOther());
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift" }));
    });

    expect(endpoint).not.toHaveBeenCalled();
  });

  it("does not fetch when all Discords are selected", () => {
    useSettingsStore.setState({
      guildIdByCharId: { "hero-1": "all" },
    });
    renderHook(() => useCharacterTooltipCatchingGuilds());

    act(() => {
      setOnlineOwner();
      useCharacterTooltipCatchingGuildsStore
        .getState()
        .setActiveOther(createOther());
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift" }));
    });

    expect(endpoint).not.toHaveBeenCalled();
  });

  it("fetches when the online owner becomes known after hovering", async () => {
    endpoint.mockResolvedValue({
      players: [
        {
          userId: "player-discord",
          accountId: "9822301",
          characterId: "617",
          guilds: [{ id: "guild-1", name: "Alpha" }],
        },
      ],
    });

    renderHook(() => useCharacterTooltipCatchingGuilds());

    act(() => {
      useCharacterTooltipCatchingGuildsStore
        .getState()
        .setActiveOther(createOther());
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift" }));
    });

    expect(endpoint).not.toHaveBeenCalled();

    act(() => {
      setOnlineOwner();
    });

    await waitFor(() => {
      expect(endpoint.mock.calls[0]?.[0]).toEqual({
        players: [
          {
            userId: "player-discord",
            accountId: "9822301",
            characterId: "617",
          },
        ],
      });
    });
  });

  it("refreshes the active tooltip when the coordinator cache updates", async () => {
    const other = createOther();
    renderHook(() => useCharacterTooltipCatchingGuilds());

    act(() => {
      setOnlineOwner();
      useCharacterTooltipCatchingGuildsStore.getState().setActiveOther(other);
      const target = getOtherCatchingGuildsTarget(other);

      if (!target) throw new Error("Expected an online player target");
      useCharacterTooltipCatchingGuildsStore.getState().setLoading(target);
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift" }));
    });

    await waitFor(() => {
      expect(refreshActiveOtherTooltip).toHaveBeenCalled();
    });
    refreshActiveOtherTooltip.mockClear();

    act(() => {
      const target = getOtherCatchingGuildsTarget(other);

      if (!target) throw new Error("Expected an online player target");
      useCharacterTooltipCatchingGuildsStore
        .getState()
        .setSuccess(
          target,
          [{ id: "guild-1", name: "Alpha" }],
          fixedNow.getTime(),
        );
    });

    await waitFor(() => {
      expect(refreshActiveOtherTooltip).toHaveBeenCalledOnce();
    });
    expect(endpoint).toHaveBeenCalledOnce();
  });

  it("ends shift mode when a focused editor stops the shift release", () => {
    renderHook(() => useCharacterTooltipCatchingGuilds());
    const editor = document.createElement("div");
    editor.addEventListener("keyup", (event) => event.stopPropagation());
    document.body.append(editor);

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift" }));
      editor.dispatchEvent(
        new KeyboardEvent("keyup", { key: "Shift", bubbles: true }),
      );
    });

    expect(
      useCharacterTooltipCatchingGuildsStore.getState().isShiftPressed,
    ).toBe(false);
    editor.remove();
  });

  it("resets shift state on window blur", () => {
    renderHook(() => useCharacterTooltipCatchingGuilds());

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Shift" }));
    });

    expect(
      useCharacterTooltipCatchingGuildsStore.getState().isShiftPressed,
    ).toBe(true);

    act(() => {
      window.dispatchEvent(new Event("blur"));
    });

    expect(
      useCharacterTooltipCatchingGuildsStore.getState().isShiftPressed,
    ).toBe(false);
  });
});
