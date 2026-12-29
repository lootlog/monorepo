import { assert, vi } from "vitest";

export const getDayGrid = (container: ParentNode) => {
  const grid = container.querySelector(
    '[data-slot="mobile-day-current"] > .relative',
  );

  assert.instanceOf(grid, HTMLDivElement);

  return grid;
};

export const getSwipeSurface = (container: ParentNode, width?: number) => {
  const surface = container.querySelector(
    '[data-slot="mobile-day-swipe-surface"]',
  );

  assert.instanceOf(surface, HTMLDivElement);

  if (width !== undefined) {
    vi.spyOn(surface, "getBoundingClientRect").mockReturnValue(
      new DOMRect(0, 0, width, 800),
    );
  }

  return surface;
};
