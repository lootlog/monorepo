import { controlLayout } from "@/test/control-layout";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createRef, type PointerEventHandler } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ScrollArea } from "./scroll-area";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ScrollArea", () => {
  it("renders overlay scrollbars and overflow for the selected orientation", async () => {
    const layout = controlLayout();
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(100);
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(100);
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(300);

    const { container, rerender } = render(
      <ScrollArea data-testid="root" orientation="horizontal">
        <div className="ll:w-[500px]">Content</div>
      </ScrollArea>,
    );

    layout();

    const root = screen.getByTestId("root");
    const viewport = container.querySelector("[data-ll-scroll-area-viewport]");

    await waitFor(() => {
      expect(
        Array.from(root.children).find(
          (element) =>
            element.getAttribute("data-orientation") === "horizontal",
        ),
      ).toBeDefined();
    });

    expect(viewport).toHaveStyle({
      overflowX: "scroll",
      overflowY: "hidden",
    });

    rerender(
      <ScrollArea data-testid="root" orientation="both">
        Content
      </ScrollArea>,
    );

    layout();

    await waitFor(() => {
      const elements = Array.from(root.children).filter((element) =>
        element.hasAttribute("data-orientation"),
      );

      expect(elements).toHaveLength(2);
    });

    expect(viewport).toHaveStyle({
      overflowX: "scroll",
      overflowY: "scroll",
    });
  });

  it("leaves horizontal gestures and wheel input at either edge to the browser", () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <ScrollArea ref={ref} orientation="horizontal">
        Content
      </ScrollArea>,
    );

    const viewport = ref.current;

    if (!viewport) throw new Error("Missing scroll viewport");
    Object.defineProperties(viewport, {
      clientWidth: { configurable: true, value: 100 },
      scrollLeft: { configurable: true, value: 0, writable: true },
      scrollWidth: { configurable: true, value: 300 },
    });

    expect(fireEvent.wheel(viewport, { deltaY: -48 })).toBe(true);
    expect(viewport.scrollLeft).toBe(0);

    viewport.scrollLeft = 100;
    expect(fireEvent.wheel(viewport, { deltaX: 48, deltaY: 12 })).toBe(true);
    expect(viewport.scrollLeft).toBe(100);

    viewport.scrollLeft = 200;
    expect(fireEvent.wheel(viewport, { deltaY: 48 })).toBe(true);
    expect(viewport.scrollLeft).toBe(200);
  });

  it("does not start a parent drag from the overlay scrollbar", async () => {
    const layout = controlLayout();
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(100);
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(100);
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(300);
    vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(100);
    const onParentPointerDown = vi.fn<PointerEventHandler<HTMLDivElement>>();

    render(
      <div onPointerDown={onParentPointerDown}>
        <ScrollArea data-testid="root">Content</ScrollArea>
      </div>,
    );

    layout();

    const root = screen.getByTestId("root");

    const scrollbar = await waitFor(() => {
      const element = Array.from(root.children).find(
        (child) => child.getAttribute("data-orientation") === "vertical",
      );

      expect(element).toBeDefined();

      if (!(element instanceof HTMLElement))
        throw new Error("Missing scrollbar");

      return element;
    });

    fireEvent.pointerDown(scrollbar, { button: 0, clientY: 20 });

    expect(onParentPointerDown).not.toHaveBeenCalled();
  });
});
