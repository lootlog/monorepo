import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type PointerEvent as ReactPointerEvent,
  type ReactElement,
  type RefObject,
} from "react";
import { cn } from "cn";
import { applyRefs, Slot, type SlotProps } from "./slot";

type Orientation = "vertical" | "horizontal";

type Scrollbar = { bar: HTMLElement; thumb: HTMLElement };

type ScrollAreaController = {
  viewportRef: RefObject<HTMLElement | null>;
  contentRef: RefObject<HTMLElement | null>;
  overflow: Record<Orientation, boolean>;
  attachScrollbar: (
    orientation: Orientation,
    scrollbar: Scrollbar,
  ) => () => void;
};

const MIN_THUMB_SIZE = 16;

const SCROLLING_ATTRIBUTE_MS = 500;

const ScrollAreaContext = createContext<ScrollAreaController | null>(null);

const useScrollArea = () => {
  const scrollArea = useContext(ScrollAreaContext);

  if (!scrollArea) throw new Error("Scroll area parts need <ScrollAreaRoot>");

  return scrollArea;
};

const readAxis = (viewport: HTMLElement, orientation: Orientation) =>
  orientation === "vertical"
    ? {
        offset: viewport.scrollTop,
        size: viewport.clientHeight,
        scrollSize: viewport.scrollHeight,
      }
    : {
        offset: viewport.scrollLeft,
        size: viewport.clientWidth,
        scrollSize: viewport.scrollWidth,
      };

const getThumbTravel = (
  viewport: HTMLElement,
  orientation: Orientation,
  { bar }: Scrollbar,
) => {
  const axis = readAxis(viewport, orientation);

  const trackSize =
    orientation === "vertical" ? bar.clientHeight : bar.clientWidth;

  const thumbSize = Math.max(
    MIN_THUMB_SIZE,
    axis.scrollSize > 0 ? (trackSize * axis.size) / axis.scrollSize : 0,
  );

  return {
    thumbSize,
    thumbRange: Math.max(0, trackSize - thumbSize),
    scrollRange: Math.max(0, axis.scrollSize - axis.size),
    offset: axis.offset,
  };
};

const placeThumb = (
  viewport: HTMLElement,
  orientation: Orientation,
  scrollbar: Scrollbar,
) => {
  const travel = getThumbTravel(viewport, orientation, scrollbar);

  const position =
    travel.scrollRange > 0
      ? (travel.offset / travel.scrollRange) * travel.thumbRange
      : 0;

  const { style } = scrollbar.thumb;

  if (orientation === "vertical") {
    style.height = `${travel.thumbSize}px`;
    style.transform = `translate3d(0, ${position}px, 0)`;
  } else {
    style.width = `${travel.thumbSize}px`;
    style.transform = `translate3d(${position}px, 0, 0)`;
  }
};

type RenderableProps<Tag extends "div"> = ComponentProps<Tag> & {
  render?: ReactElement<SlotProps>;
};

export function ScrollAreaRoot({
  render,
  onPointerEnter,
  onPointerLeave,
  ...props
}: RenderableProps<"div">) {
  const viewportRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLElement>(null);
  const scrollbarsRef = useRef(new Map<Orientation, Scrollbar>());
  const hoveringRef = useRef(false);
  const scrollingRef = useRef(false);

  const [overflow, setOverflow] = useState({
    vertical: false,
    horizontal: false,
  });

  const placeThumbs = () => {
    const viewport = viewportRef.current;

    if (!viewport || !(hoveringRef.current || scrollingRef.current)) return;

    for (const [orientation, scrollbar] of scrollbarsRef.current) {
      placeThumb(viewport, orientation, scrollbar);
    }
  };

  const markScrollbars = (attribute: string, present: boolean) => {
    for (const { bar } of scrollbarsRef.current.values()) {
      bar.toggleAttribute(attribute, present);
    }
  };

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- observes the viewport's size and scroll position to show and move the overlay scrollbars
  useEffect(() => {
    const viewport = viewportRef.current;

    if (!viewport) return undefined;

    let frame: number | null = null;
    let scrollingTimer: number | null = null;

    const measureOverflow = () => {
      const next = {
        vertical: viewport.scrollHeight > viewport.clientHeight,
        horizontal: viewport.scrollWidth > viewport.clientWidth,
      };

      setOverflow((current) =>
        current.vertical === next.vertical &&
        current.horizontal === next.horizontal
          ? current
          : next,
      );
      placeThumbs();
    };

    const handleScroll = () => {
      scrollingRef.current = true;
      markScrollbars("data-scrolling", true);

      if (frame === null) {
        frame = requestAnimationFrame(() => {
          frame = null;
          placeThumbs();
        });
      }

      if (scrollingTimer !== null) window.clearTimeout(scrollingTimer);

      scrollingTimer = window.setTimeout(() => {
        scrollingTimer = null;
        scrollingRef.current = false;
        markScrollbars("data-scrolling", false);
      }, SCROLLING_ATTRIBUTE_MS);
    };

    const resizeObserver = new ResizeObserver(measureOverflow);

    resizeObserver.observe(viewport);

    if (contentRef.current) resizeObserver.observe(contentRef.current);

    measureOverflow();
    viewport.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      if (frame !== null) cancelAnimationFrame(frame);

      if (scrollingTimer !== null) window.clearTimeout(scrollingTimer);

      resizeObserver.disconnect();
      viewport.removeEventListener("scroll", handleScroll);
    };
  }, []);

  const rootProps = {
    ...props,
    onPointerEnter: (event: ReactPointerEvent<HTMLDivElement>) => {
      onPointerEnter?.(event);
      hoveringRef.current = true;
      markScrollbars("data-hovering", true);
      placeThumbs();
    },
    onPointerLeave: (event: ReactPointerEvent<HTMLDivElement>) => {
      onPointerLeave?.(event);
      hoveringRef.current = false;
      markScrollbars("data-hovering", false);
    },
  };

  return (
    <ScrollAreaContext.Provider
      // oxlint-disable-next-line react-doctor/jsx-no-constructed-context-values -- Vite React Compiler caches this object by its fields (vite.shared.ts enables compiler: true).
      value={{
        viewportRef,
        contentRef,
        overflow,
        attachScrollbar: (orientation, scrollbar) => {
          scrollbarsRef.current.set(orientation, scrollbar);
          scrollbar.bar.toggleAttribute("data-hovering", hoveringRef.current);
          scrollbar.bar.toggleAttribute("data-scrolling", scrollingRef.current);
          placeThumbs();

          return () => {
            scrollbarsRef.current.delete(orientation);
          };
        },
      }}
    >
      {render ? (
        <Slot element={render} {...rootProps} />
      ) : (
        <div {...rootProps} />
      )}
    </ScrollAreaContext.Provider>
  );
}

export function ScrollAreaViewport({
  render,
  ref,
  ...props
}: RenderableProps<"div">) {
  const { viewportRef } = useScrollArea();

  const viewportProps = {
    ...props,
    className: cn("ll-scroll-area-viewport", props.className),
    ref: (element: HTMLElement | null) =>
      applyRefs<HTMLElement>(element, viewportRef, ref),
  };

  return render ? (
    <Slot element={render} {...viewportProps} />
  ) : (
    <div {...viewportProps} />
  );
}

export function ScrollAreaContent({
  render,
  ref,
  style,
  ...props
}: RenderableProps<"div">) {
  const { contentRef } = useScrollArea();

  const contentProps = {
    ...props,
    style: { minWidth: "fit-content", ...style },
    ref: (element: HTMLElement | null) =>
      applyRefs<HTMLElement>(element, contentRef, ref),
  };

  return render ? (
    <Slot element={render} {...contentProps} />
  ) : (
    <div {...contentProps} />
  );
}

type ScrollAreaScrollbarProps = {
  orientation: Orientation;
  className?: string;
  thumbClassName?: string;
};

export function ScrollAreaScrollbar({
  orientation,
  className,
  thumbClassName,
}: ScrollAreaScrollbarProps) {
  const { attachScrollbar, overflow, viewportRef } = useScrollArea();
  const dragRef = useRef<{ pointer: number; scroll: number }>(null);

  if (!overflow[orientation]) return null;

  const isVertical = orientation === "vertical";

  const getPointer = (event: ReactPointerEvent) =>
    isVertical ? event.clientY : event.clientX;

  const scrollTo = (viewport: HTMLElement, position: number) => {
    if (isVertical) viewport.scrollTop = position;
    else viewport.scrollLeft = position;
  };

  return (
    <div
      ref={(bar) => {
        const thumb = bar?.firstElementChild;

        return bar && thumb instanceof HTMLElement
          ? attachScrollbar(orientation, { bar, thumb })
          : undefined;
      }}
      data-orientation={orientation}
      className={className}
      style={{
        position: "absolute",
        touchAction: "none",
        ...(isVertical
          ? { top: 0, right: 0, bottom: 0 }
          : { left: 0, right: 0, bottom: 0 }),
      }}
      onPointerDown={(event) => {
        event.stopPropagation();

        const viewport = viewportRef.current;
        const bar = event.currentTarget;
        const thumb = bar.firstElementChild;

        if (
          !viewport ||
          event.button !== 0 ||
          !(thumb instanceof HTMLElement)
        ) {
          return;
        }

        event.preventDefault();

        if (event.target !== thumb) {
          const rect = bar.getBoundingClientRect();
          const travel = getThumbTravel(viewport, orientation, { bar, thumb });

          const pressed =
            getPointer(event) -
            (isVertical ? rect.top : rect.left) -
            travel.thumbSize / 2;

          if (travel.thumbRange > 0) {
            scrollTo(
              viewport,
              (pressed / travel.thumbRange) * travel.scrollRange,
            );
          }
        }

        bar.setPointerCapture?.(event.pointerId);
        dragRef.current = {
          pointer: getPointer(event),
          scroll: readAxis(viewport, orientation).offset,
        };
      }}
      onPointerMove={(event) => {
        const viewport = viewportRef.current;
        const drag = dragRef.current;
        const thumb = event.currentTarget.firstElementChild;

        if (!viewport || !drag || !(thumb instanceof HTMLElement)) return;

        const travel = getThumbTravel(viewport, orientation, {
          bar: event.currentTarget,
          thumb,
        });

        if (travel.thumbRange > 0) {
          scrollTo(
            viewport,
            drag.scroll +
              ((getPointer(event) - drag.pointer) / travel.thumbRange) *
                travel.scrollRange,
          );
        }
      }}
      onPointerUp={() => {
        dragRef.current = null;
      }}
      onPointerCancel={() => {
        dragRef.current = null;
      }}
    >
      <div className={thumbClassName} />
    </div>
  );
}
