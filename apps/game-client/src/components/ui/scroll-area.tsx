import {
  ScrollAreaContent,
  ScrollAreaRoot,
  ScrollAreaViewport,
} from "./primitives/scroll-area-primitive";
import { applyRefs } from "./primitives/slot";
import { ScrollBar } from "./scroll-bar";
import { cn } from "cn";
import {
  type ComponentProps,
  type CSSProperties,
  useEffect,
  useRef,
} from "react";

type ScrollAreaOrientation = "vertical" | "horizontal" | "both";

export type ScrollAreaProps = ComponentProps<"div"> & {
  orientation?: ScrollAreaOrientation;
  viewportStyle?: CSSProperties;
};

export const ScrollArea = ({
  children,
  className,
  orientation = "vertical",
  viewportStyle,
  ref,
  ...props
}: ScrollAreaProps) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- non-passive wheel listener that scrolls horizontal areas with the vertical wheel
  useEffect(() => {
    const viewport = viewportRef.current;

    if (!viewport || orientation !== "horizontal") return;

    const handleWheel = (event: WheelEvent) => {
      if (
        event.deltaY === 0 ||
        Math.abs(event.deltaX) >= Math.abs(event.deltaY)
      ) {
        return;
      }

      const maximumScrollLeft = Math.max(
        0,
        viewport.scrollWidth - viewport.clientWidth,
      );

      const nextScrollLeft = Math.min(
        maximumScrollLeft,
        Math.max(0, viewport.scrollLeft + event.deltaY),
      );

      if (nextScrollLeft === viewport.scrollLeft) return;

      event.preventDefault();
      viewport.scrollLeft = nextScrollLeft;
    };

    viewport.addEventListener("wheel", handleWheel, { passive: false });

    return () => viewport.removeEventListener("wheel", handleWheel);
  }, [orientation]);

  const overflowStyle: CSSProperties = {
    overflowX: orientation === "vertical" ? "hidden" : "scroll",
    overflowY: orientation === "horizontal" ? "hidden" : "scroll",
  };

  const contentStyle: CSSProperties | undefined =
    orientation === "vertical" ? { minWidth: 0, width: "100%" } : undefined;

  return (
    <ScrollAreaRoot
      {...props}
      className={cn(
        "ll:relative ll:min-h-0 ll:min-w-0 ll:overflow-hidden",
        className,
      )}
    >
      <ScrollAreaViewport
        ref={(element) => applyRefs(element, viewportRef, ref)}
        data-ll-scroll-area-viewport=""
        className="ll-scroll-area-viewport ll:h-full ll:w-full ll:max-h-[inherit] ll:rounded-[inherit] ll:select-text"
        style={{ ...overflowStyle, ...viewportStyle }}
      >
        <ScrollAreaContent className="ll:min-h-full" style={contentStyle}>
          {children}
        </ScrollAreaContent>
      </ScrollAreaViewport>
      {orientation !== "horizontal" && <ScrollBar />}
      {orientation !== "vertical" && <ScrollBar orientation="horizontal" />}
    </ScrollAreaRoot>
  );
};
