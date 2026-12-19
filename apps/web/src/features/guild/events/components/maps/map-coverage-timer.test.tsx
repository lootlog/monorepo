// @vitest-environment happy-dom

import { initializeTestTranslations } from "@/lib/testing/i18n";
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CoverageGapResponseDto as CoverageGap } from "@lootlog/client/main";
import { MapCoverageTimer } from "./map-coverage-timer";
import type { WindowStatus } from "../../hooks/use-window-status";
import type { MapStatus } from "./map-status";

await initializeTestTranslations();

const createGap = (
  id: string,
  gapType: CoverageGap["gapType"],
  startedAt: string,
): CoverageGap => ({
  id,
  mapId: "map-1",
  heroNpcId: "hero-1",
  gapType,
  startedAt,
  endedAt: null,
  durationSeconds: null,
});

const timer = (
  status: MapStatus,
  activeGap: CoverageGap | null,
  windowStatus: WindowStatus = "OPEN",
) => (
  <MapCoverageTimer
    mapId="map-1"
    status={status}
    activeGap={activeGap}
    windowStatus={windowStatus}
  />
);

describe("MapCoverageTimer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime("2026-08-12T12:10:00.000Z");
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("counts from confirmed gaps and stops when coverage returns", () => {
    const gap = createGap("previous", "UNCOVERED", "2026-08-12T12:05:00.000Z");

    const { container, rerender } = render(timer("ASSIGNED_UNKNOWN", gap));
    expect(container.textContent).toBe("00:05:00");
    rerender(timer("ASSIGNED_PRESENT", gap));
    expect(container.textContent).toBe("");
    rerender(timer("ASSIGNED_UNKNOWN", { ...gap }));
    expect(container.textContent).toBe("");
    rerender(timer("ASSIGNED_ABSENT", gap));
    expect(container.textContent).toBe("≈00:00:00");
    rerender(timer("ASSIGNED_ABSENT", null));
    expect(container.textContent).toBe("≈00:00:00");

    const current = createGap(
      "current",
      "UNCOVERED",
      "2026-08-12T12:09:58.000Z",
    );

    rerender(timer("ASSIGNED_PRESENT", null));
    rerender(timer("ASSIGNED_PRESENT", current));
    expect(container.textContent).toBe("");
    rerender(timer("ASSIGNED_ABSENT", current));
    expect(container.textContent).toBe("00:00:02");
    rerender(timer("ASSIGNED_UNKNOWN", current));
    expect(container.textContent).toBe("00:00:02");
    rerender(timer("ASSIGNED_AFK", current));
    act(() => vi.advanceTimersByTime(2000));
    expect(container.textContent).toBe("00:00:04");
    rerender(timer("UNASSIGNED", gap));
    expect(container.textContent).toBe("");
    rerender(
      timer(
        "UNASSIGNED",
        createGap("next", "UNASSIGNED", "2026-08-12T12:10:01.000Z"),
      ),
    );
    expect(container.textContent).toBe("00:00:01");
  });

  it("estimates only continuous observed absence and switches to the confirmed start", () => {
    const { container, rerender } = render(timer("ASSIGNED_ABSENT", null));
    act(() => vi.advanceTimersByTime(2000));
    expect(container.textContent).toBe("≈00:00:02");
    rerender(timer("ASSIGNED_AFK", null, "OVERDUE"));
    act(() => vi.advanceTimersByTime(1000));
    expect(container.textContent).toBe("≈00:00:03");
    rerender(timer("ASSIGNED_UNKNOWN", null));
    expect(container.textContent).toBe("");
    rerender(timer("ASSIGNED_AFK", null));
    expect(container.textContent).toBe("≈00:00:00");
    rerender(timer("ASSIGNED_AFK", null, "NONE"));
    expect(container.textContent).toBe("");
    act(() => vi.advanceTimersByTime(1000));
    rerender(timer("ASSIGNED_ABSENT", null));
    expect(container.textContent).toBe("≈00:00:00");
    rerender(
      timer(
        "ASSIGNED_ABSENT",
        createGap("fresh", "UNCOVERED", "2026-08-12T12:09:00.000Z"),
      ),
    );
    expect(container.textContent).toBe("00:01:04");
  });

  it("uses one clock interval for all active timer subscribers", () => {
    const setIntervalSpy = vi.spyOn(globalThis, "setInterval");

    const gap = createGap("first", "UNCOVERED", "2026-08-12T12:05:00.000Z");

    const first = render(
      <MapCoverageTimer
        mapId="map-1"
        status="ASSIGNED_ABSENT"
        activeGap={null}
        windowStatus="OPEN"
      />,
    );

    const second = render(
      <MapCoverageTimer
        mapId="map-2"
        status="ASSIGNED_ABSENT"
        activeGap={{ ...gap, id: "second", mapId: "map-2" }}
        windowStatus="OVERDUE"
      />,
    );

    expect(setIntervalSpy).toHaveBeenCalledTimes(1);
    first.unmount();
    act(() => vi.advanceTimersByTime(1000));
    expect(second.container.textContent).toBe("00:05:01");
  });
});
