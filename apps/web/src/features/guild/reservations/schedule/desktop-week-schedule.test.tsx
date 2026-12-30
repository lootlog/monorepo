import { createReservationSegment } from "./reservation-segment-fixture";
// @vitest-environment happy-dom

import {
  cleanup,
  fireEvent,
  render as renderTestingLibrary,
} from "@testing-library/react";

import { afterEach, assert, describe, expect, it, vi } from "vitest";
import type { ReservationSettings } from "@lootlog/domain/reservations";
import { createMemberDirectoryTestWrapper } from "@/lib/testing/member-directory";
import { HEADER_HEIGHT, LABEL_COLUMN_WIDTH, MIN_ROW_HEIGHT } from "./constants";
import { DesktopWeekSchedule } from "./desktop-week-schedule";
import type { ReservationSegment } from "./types";

const wrapper = await createMemberDirectoryTestWrapper([]);

const render = (ui: React.ReactNode) => renderTestingLibrary(ui, { wrapper });

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const settings = {
  reservationMaxDurationMinutes: 180,
  reservationMinDurationMinutes: 30,
  reservationTimeGranularityMinutes: 15,
  reservationMaxAdvanceDays: 7,
  reservationActiveLimitPerSpot: 3,
} satisfies ReservationSettings;

const renderSchedule = (segments: ReservationSegment[] = []) => {
  const onRangeSelect = vi.fn();

  const renderWeek = (weekSegments: ReservationSegment[]) => (
    <DesktopWeekSchedule
      weekStart={new Date(2026, 0, 5)}
      segments={weekSegments}
      settings={settings}
      onRangeSelect={onRangeSelect}
      onReservationSelect={vi.fn()}
      onReservationCancel={vi.fn()}
    />
  );

  const { container, rerender } = render(renderWeek(segments));
  const grid = container.querySelector(".grid");
  assert.instanceOf(grid, HTMLDivElement);
  vi.spyOn(grid, "getBoundingClientRect").mockReturnValue(
    new DOMRect(
      0,
      0,
      LABEL_COLUMN_WIDTH + 700,
      HEADER_HEIGHT + 24 * MIN_ROW_HEIGHT,
    ),
  );

  return {
    container,
    grid,
    onRangeSelect,
    setSegments: (next: ReservationSegment[]) => rerender(renderWeek(next)),
  };
};

const openReservationMenu = (container: HTMLElement) => {
  const reservationBlock = container.querySelector(".reservation-card");
  assert.instanceOf(reservationBlock, HTMLButtonElement);
  fireEvent.contextMenu(reservationBlock);
  expect(
    document.querySelector('[data-slot="context-menu-content"]'),
  ).not.toBeNull();
};

const moveSelection = (
  grid: HTMLDivElement,
  start: { day: number; minutes: number },
  end: { day: number; minutes: number },
) => {
  const toPointerCoordinates = (point: { day: number; minutes: number }) => ({
    clientX: LABEL_COLUMN_WIDTH + point.day * 100 + 10,
    clientY: HEADER_HEIGHT + (point.minutes / 60) * MIN_ROW_HEIGHT + 1,
  });

  fireEvent.pointerDown(grid, {
    button: 0,
    ...toPointerCoordinates(start),
    pointerId: 1,
    pointerType: "mouse",
  });
  fireEvent.pointerMove(grid, {
    ...toPointerCoordinates(end),
    pointerId: 1,
    pointerType: "mouse",
  });
};

describe("DesktopWeekSchedule", () => {
  it("renders only segments from the visible week", () => {
    const { container } = renderSchedule([
      createReservationSegment(-1),
      createReservationSegment(3),
      createReservationSegment(7),
    ]);

    expect(container.querySelectorAll(".reservation-card")).toHaveLength(1);
  });

  it("uses the first outside click only to dismiss an open context menu", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 7, 12, 0));

    const { container, grid, onRangeSelect } = renderSchedule([
      createReservationSegment(),
    ]);

    openReservationMenu(container);

    fireEvent.pointerDown(grid, {
      button: 0,
      clientX: LABEL_COLUMN_WIDTH + 410,
      clientY: HEADER_HEIGHT + 14 * MIN_ROW_HEIGHT + 1,
      pointerId: 2,
      pointerType: "mouse",
    });
    fireEvent.pointerUp(grid, {
      button: 0,
      clientX: LABEL_COLUMN_WIDTH + 410,
      clientY: HEADER_HEIGHT + 14 * MIN_ROW_HEIGHT + 1,
      pointerId: 2,
      pointerType: "mouse",
    });

    expect(onRangeSelect).not.toHaveBeenCalled();
  });

  it("keeps range selection working after a reservation with an open context menu is removed", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 4, 12, 0));

    const { container, grid, onRangeSelect, setSegments } = renderSchedule([
      createReservationSegment(),
    ]);

    openReservationMenu(container);

    setSegments([]);
    expect(container.querySelector(".reservation-card")).toBeNull();

    moveSelection(
      grid,
      { day: 0, minutes: 10 * 60 },
      { day: 0, minutes: 10 * 60 + 45 },
    );
    fireEvent.pointerUp(grid, { pointerId: 1, pointerType: "mouse" });

    expect(onRangeSelect).toHaveBeenCalledWith({
      startsAt: new Date(2026, 0, 5, 10, 0),
      endsAt: new Date(2026, 0, 5, 11, 0),
    });
  });

  it("centers the current time marker in the viewport on mount", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 7, 12, 0));
    const nowTop = HEADER_HEIGHT + 12 * MIN_ROW_HEIGHT;

    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
      function (this: HTMLElement) {
        return this.dataset.slot === "scroll-area-viewport"
          ? new DOMRect(0, 0, 800, 400)
          : new DOMRect(0, nowTop, 800, 2);
      },
    );

    const scrollTo = vi
      .spyOn(HTMLElement.prototype, "scrollTo")
      .mockImplementation(() => undefined);

    const { container } = render(
      <DesktopWeekSchedule
        weekStart={new Date(2026, 0, 5)}
        segments={[]}
        settings={settings}
        onRangeSelect={vi.fn()}
        onReservationSelect={vi.fn()}
      />,
    );

    const scrollViewport = container.querySelector(
      '[data-slot="scroll-area-viewport"]',
    );

    assert.instanceOf(scrollViewport, HTMLElement);

    expect(scrollTo).toHaveBeenCalledWith({ top: nowTop - 200 });
    expect(scrollTo.mock.instances).toContain(scrollViewport);
  });

  it("selects the maximum allowed range across midnight", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 4, 12, 0));
    const { grid, onRangeSelect } = renderSchedule();
    moveSelection(
      grid,
      { day: 0, minutes: 23 * 60 },
      { day: 1, minutes: 23 * 60 },
    );

    fireEvent.pointerUp(grid, { pointerId: 1, pointerType: "mouse" });

    expect(onRangeSelect).toHaveBeenCalledWith({
      startsAt: new Date(2026, 0, 5, 23, 0),
      endsAt: new Date(2026, 0, 6, 2, 0),
    });
  });

  it("selects a range across midnight when dragging backwards", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 4, 12, 0));
    const { grid, onRangeSelect } = renderSchedule();
    moveSelection(grid, { day: 1, minutes: 60 }, { day: 0, minutes: 23 * 60 });

    fireEvent.pointerUp(grid, { pointerId: 1, pointerType: "mouse" });

    expect(onRangeSelect).toHaveBeenCalledWith({
      startsAt: new Date(2026, 0, 5, 23, 0),
      endsAt: new Date(2026, 0, 6, 1, 15),
    });
  });

  it("keeps same-day range selection unchanged", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 4, 12, 0));
    const { grid, onRangeSelect } = renderSchedule();
    moveSelection(
      grid,
      { day: 0, minutes: 10 * 60 },
      { day: 0, minutes: 10 * 60 + 45 },
    );

    fireEvent.pointerUp(grid, { pointerId: 1, pointerType: "mouse" });

    expect(onRangeSelect).toHaveBeenCalledWith({
      startsAt: new Date(2026, 0, 5, 10, 0),
      endsAt: new Date(2026, 0, 5, 11, 0),
    });
  });
});
