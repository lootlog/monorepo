import { fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WindowResizeHandle } from "@/components/draggable-window/window-resize-handle";

const originalOffsetWidthDescriptor = Object.getOwnPropertyDescriptor(
  HTMLDivElement.prototype,
  "offsetWidth",
);

const originalOffsetHeightDescriptor = Object.getOwnPropertyDescriptor(
  HTMLDivElement.prototype,
  "offsetHeight",
);

const renderResizeHandle = ({
  allowHorizontalResize = true,
  allowVerticalResize = true,
}: {
  allowHorizontalResize?: boolean;
  allowVerticalResize?: boolean;
}) => {
  const handleResize =
    vi.fn<(size: { width: number; height: number }) => void>();

  Object.defineProperty(HTMLDivElement.prototype, "offsetWidth", {
    configurable: true,
    get: () => 200,
  });
  Object.defineProperty(HTMLDivElement.prototype, "offsetHeight", {
    configurable: true,
    get: () => 130,
  });

  const { container } = render(
    <div data-testid="window-root" data-ll-draggable-window="">
      <div>
        <WindowResizeHandle
          minWidth={120}
          minHeight={80}
          allowHorizontalResize={allowHorizontalResize}
          allowVerticalResize={allowVerticalResize}
          onResize={handleResize}
          onResizeStart={vi.fn<() => void>()}
          onResizeEnd={vi.fn<() => void>()}
        />
      </div>
    </div>,
  );

  const resizeHandle = container.querySelector(
    "[data-ll-window-resize-handle]",
  );

  if (!(resizeHandle instanceof HTMLButtonElement)) {
    throw new Error("Expected resize handle");
  }

  return {
    handleResize,
    resizeHandle,
  };
};

describe("WindowResizeHandle", () => {
  it("resizes the permitted axis with keyboard arrows", () => {
    const { resizeHandle, handleResize } = renderResizeHandle({
      allowVerticalResize: false,
    });

    fireEvent.keyDown(resizeHandle, { key: "ArrowRight", shiftKey: true });
    expect(handleResize).toHaveBeenLastCalledWith({ width: 210, height: 130 });
    fireEvent.keyUp(resizeHandle, { key: "ArrowRight" });
    handleResize.mockClear();
    fireEvent.keyDown(resizeHandle, { key: "ArrowDown" });
    expect(handleResize).not.toHaveBeenCalled();
  });

  afterEach(() => {
    if (originalOffsetWidthDescriptor) {
      Object.defineProperty(
        HTMLDivElement.prototype,
        "offsetWidth",
        originalOffsetWidthDescriptor,
      );
    }

    if (originalOffsetHeightDescriptor) {
      Object.defineProperty(
        HTMLDivElement.prototype,
        "offsetHeight",
        originalOffsetHeightDescriptor,
      );
    }
  });

  it.each([
    { horizontal: true, vertical: false, width: 240, height: 130 },
    { horizontal: false, vertical: true, width: 200, height: 180 },
    { horizontal: true, vertical: true, width: 240, height: 180 },
  ])(
    "constrains a diagonal drag to allowed axes (horizontal $horizontal, vertical $vertical)",
    ({ horizontal, vertical, width, height }) => {
      const { handleResize, resizeHandle } = renderResizeHandle({
        allowHorizontalResize: horizontal,
        allowVerticalResize: vertical,
      });

      fireEvent.mouseDown(resizeHandle, { clientX: 100, clientY: 100 });
      fireEvent.mouseMove(document, { buttons: 1, clientX: 140, clientY: 150 });
      fireEvent.mouseUp(document);

      expect(handleResize).toHaveBeenLastCalledWith({ width, height });
    },
  );
});
