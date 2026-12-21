export type FloatingSide = "top" | "bottom" | "left" | "right";

export type FloatingAlign = "start" | "center" | "end";

type AnchorRect = Pick<
  DOMRect,
  "left" | "top" | "right" | "bottom" | "width" | "height"
>;

export type FloatingAnchor = { getBoundingClientRect: () => AnchorRect };

export type FloatingPlacement = {
  side: FloatingSide;
  align: FloatingAlign;
  sideOffset: number;
  alignOffset: number;
  collisionPadding: number;
};

const OPPOSITE_SIDE: Record<FloatingSide, FloatingSide> = {
  top: "bottom",
  bottom: "top",
  left: "right",
  right: "left",
};

const clampStart = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, max));

const snapToDevicePixel = (value: number) => {
  const ratio = window.devicePixelRatio || 1;

  return Math.round(value * ratio) / ratio;
};

const alignAlong = (
  align: FloatingAlign,
  anchorStart: number,
  anchorSize: number,
  size: number,
  alignOffset: number,
) => {
  if (align === "start") return anchorStart + alignOffset;

  if (align === "end") return anchorStart + anchorSize - size - alignOffset;

  return anchorStart + anchorSize / 2 - size / 2 + alignOffset;
};

export const placeFloating = (
  positioner: HTMLElement,
  anchor: FloatingAnchor,
  { side, align, sideOffset, alignOffset, collisionPadding }: FloatingPlacement,
) => {
  const rect = anchor.getBoundingClientRect();
  const viewportWidth = document.documentElement.clientWidth;
  const viewportHeight = document.documentElement.clientHeight;

  const space: Record<FloatingSide, number> = {
    top: rect.top - sideOffset - collisionPadding,
    bottom: viewportHeight - rect.bottom - sideOffset - collisionPadding,
    left: rect.left - sideOffset - collisionPadding,
    right: viewportWidth - rect.right - sideOffset - collisionPadding,
  };

  const isVertical = side === "top" || side === "bottom";
  const { style } = positioner;

  style.position = "fixed";
  style.left = "0px";
  style.top = "0px";
  style.setProperty("--anchor-width", `${rect.width}px`);
  style.setProperty("--anchor-height", `${rect.height}px`);
  style.setProperty(
    isVertical ? "--available-height" : "--available-width",
    `${Math.max(0, space[side], space[OPPOSITE_SIDE[side]])}px`,
  );
  style.setProperty(
    isVertical ? "--available-width" : "--available-height",
    `${(isVertical ? viewportWidth : viewportHeight) - 2 * collisionPadding}px`,
  );

  const width = positioner.offsetWidth;
  const height = positioner.offsetHeight;
  const needed = isVertical ? height : width;

  const placedSide =
    space[side] < needed && space[OPPOSITE_SIDE[side]] > space[side]
      ? OPPOSITE_SIDE[side]
      : side;

  style.setProperty(
    isVertical ? "--available-height" : "--available-width",
    `${Math.max(0, space[placedSide])}px`,
  );

  let left: number;
  let top: number;

  if (isVertical) {
    left = alignAlong(align, rect.left, rect.width, width, alignOffset);
    top =
      placedSide === "top"
        ? rect.top - sideOffset - positioner.offsetHeight
        : rect.bottom + sideOffset;
  } else {
    top = alignAlong(align, rect.top, rect.height, height, alignOffset);
    left =
      placedSide === "left"
        ? rect.left - sideOffset - positioner.offsetWidth
        : rect.right + sideOffset;
  }

  left = clampStart(
    left,
    collisionPadding,
    viewportWidth - positioner.offsetWidth - collisionPadding,
  );
  top = clampStart(
    top,
    collisionPadding,
    viewportHeight - positioner.offsetHeight - collisionPadding,
  );

  const originX = isVertical
    ? `${rect.left + rect.width / 2 - left}px`
    : placedSide === "left"
      ? "100%"
      : "0px";

  const originY = isVertical
    ? placedSide === "top"
      ? "100%"
      : "0px"
    : `${rect.top + rect.height / 2 - top}px`;

  style.transform = `translate(${snapToDevicePixel(left)}px, ${snapToDevicePixel(top)}px)`;
  style.setProperty("--transform-origin", `${originX} ${originY}`);

  for (const element of [positioner, positioner.firstElementChild]) {
    if (element instanceof HTMLElement) {
      element.dataset.side = placedSide;
      element.dataset.align = align;
    }
  }
};

export const trackFloating = (
  positioner: HTMLElement,
  anchor: FloatingAnchor,
  place: () => void,
) => {
  let frame: number | null = null;

  const schedule = () => {
    frame ??= requestAnimationFrame(() => {
      frame = null;
      place();
    });
  };

  const resizeObserver = new ResizeObserver(schedule);

  resizeObserver.observe(positioner);

  if (anchor instanceof Element) resizeObserver.observe(anchor);

  window.addEventListener("resize", schedule);
  window.addEventListener("scroll", schedule, { capture: true, passive: true });

  return () => {
    if (frame !== null) cancelAnimationFrame(frame);

    resizeObserver.disconnect();
    window.removeEventListener("resize", schedule);
    window.removeEventListener("scroll", schedule, { capture: true });
  };
};
