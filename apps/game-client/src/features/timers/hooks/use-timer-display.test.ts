import { createTimerFixture } from "@/test/timer-fixtures";
import { normalizeTimerResponse } from "@/api/timers.api";
import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { NpcType } from "@/api/npcs.api";
import { useTimersStore } from "@/store/timers.store";
import { useTimerDisplay } from "./use-timer-display";

describe("useTimerDisplay", () => {
  beforeEach(() => {
    useTimersStore.setState({
      timersColors: {
        Tanroth: "custom-red",
        Mushita: "white",
      },
      customColors: {
        "custom-red": {
          id: "custom-red",
          name: "Custom red",
          borderColor: "#f00",
          backgroundColor: "#fee",
        },
      },
      overriddenDefaultColors: {
        white: {
          borderColor: "#111",
          backgroundColor: "#333",
        },
      },
      displayConfig: {
        legacyAppearance: false,
        showType: true,
        showLevel: true,
        fontSize: 11,
        minColumnWidth: 120,
        singleTimerDisplayMode: "row",
      },
      generalConfig: {
        removeTimerAfterMs: 30_000,
        timersGrouping: false,
        timersUnderBag: false,
        countdownMode: "min",
        compactView: false,
      },
    });
  });

  it("builds display data for a regular timer with a custom color", () => {
    const { result } = renderHook(() =>
      useTimerDisplay(createTimerFixture({ wasReset: true })),
    );

    expect(result.current).toMatchObject({
      isPending: false,
      selectedColor: "custom-red",
      paint: { accent: "#f00", fill: "#fee" },
      resetIndicator: "[R] ",
      npcDetails: " (120w)",
      countdownMode: "min",
    });
    expect(result.current.shortname).toMatch(/^\[.*\]$/);
  });

  it("shows manual and NPC type indicators for manual typed timers", () => {
    const { result } = renderHook(() =>
      useTimerDisplay(
        createTimerFixture({
          npc: {
            ...createTimerFixture().npc,
            type: NpcType.ELITE2,
            margonemType: 999,
          },
        }),
      ),
    );

    expect(result.current.shortname).toBe("[M][E2]");
  });

  it("shows only the manual indicator for manual timers without a known NPC type", () => {
    const { result } = renderHook(() =>
      useTimerDisplay(
        normalizeTimerResponse({
          ...createTimerFixture(),
          member: undefined,
          npc: {
            ...createTimerFixture().npc,
            templateId: null,
            type: NpcType.NPC,
            margonemType: "999",
            wt: "10",
            location: "Ruins",
          },
        }),
      ),
    );

    expect(result.current.shortname).toBe("[M]");
  });

  it("keeps regular typed timer indicators unchanged", () => {
    const { result } = renderHook(() =>
      useTimerDisplay(
        createTimerFixture({
          npc: {
            ...createTimerFixture().npc,
            type: NpcType.ELITE2,
          },
        }),
      ),
    );

    expect(result.current.shortname).toBe("[E2]");
  });

  it("resolves pending state and overridden colors without clock data", () => {
    const { result } = renderHook(() =>
      useTimerDisplay(
        createTimerFixture({
          npc: {
            ...createTimerFixture().npc,
            name: "Mushita",
          },
          isPending: true,
        }),
      ),
    );

    expect(result.current).toMatchObject({
      isPending: true,
      selectedColor: "white",
      paint: { accent: "#111", fill: "#333" },
      countdownMode: "min",
    });
  });

  it("does not rerender a timer when an unrelated timer setting changes", () => {
    let renderCount = 0;

    renderHook(() => {
      renderCount += 1;

      return useTimerDisplay(createTimerFixture());
    });

    act(() => {
      useTimersStore.setState({ timerFiltersSearchText: "unrelated" });
    });

    expect(renderCount).toBe(1);
  });
  it("switches built-in paint immediately without changing stored color preferences", () => {
    useTimersStore.setState({
      timersColors: { Tanroth: "white" },
      overriddenDefaultColors: {},
    });
    const colors = useTimersStore.getState().timersColors;
    const { result } = renderHook(() => useTimerDisplay(createTimerFixture()));
    expect(result.current.paint).toEqual({
      accent: "#9ca3af66",
      fill: "#9ca3af00",
    });
    act(() =>
      useTimersStore.getState().setDisplayConfig({
        ...useTimersStore.getState().displayConfig,
        legacyAppearance: true,
      }),
    );
    expect(result.current.paint).toEqual({
      accent: "#9ca3af",
      fill: "#9ca3af33",
      hoverFill: "#9ca3af66",
    });
    expect(useTimersStore.getState().timersColors).toBe(colors);
    act(() =>
      useTimersStore.getState().setDisplayConfig({
        ...useTimersStore.getState().displayConfig,
        legacyAppearance: false,
      }),
    );
    expect(result.current.paint.fill).toBe("#9ca3af00");
  });

  it("preserves overridden colors when enabling legacy appearance", () => {
    useTimersStore.setState({
      timersColors: { Tanroth: "red" },
      overriddenDefaultColors: {
        red: { borderColor: "#123456", backgroundColor: "#abcdef33" },
      },
    });
    const { result } = renderHook(() => useTimerDisplay(createTimerFixture()));
    act(() =>
      useTimersStore.getState().setDisplayConfig({
        ...useTimersStore.getState().displayConfig,
        legacyAppearance: true,
      }),
    );
    expect(result.current.paint).toEqual({
      accent: "#123456",
      fill: "#abcdef33",
      hoverFill: "#deffff33",
    });
    expect(useTimersStore.getState().overriddenDefaultColors.red).toEqual({
      borderColor: "#123456",
      backgroundColor: "#abcdef33",
    });
  });
  it("preserves custom fills and names across appearance changes", () => {
    const customColors = useTimersStore.getState().customColors;
    const { result } = renderHook(() => useTimerDisplay(createTimerFixture()));

    act(() =>
      useTimersStore.getState().setDisplayConfig({
        ...useTimersStore.getState().displayConfig,
        legacyAppearance: true,
      }),
    );

    expect(result.current.paint).toEqual({
      accent: "#f00",
      fill: "#fee",
      hoverFill: "#ffffff",
    });
    expect(useTimersStore.getState().customColors).toBe(customColors);
  });
});
