import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SharedTooltipProvider,
  useSharedTooltip,
} from "./shared-tooltip-provider";

function Trigger() {
  const tooltip = useSharedTooltip();

  const show = (element: HTMLElement) =>
    tooltip?.showTooltip("Item details", element.getBoundingClientRect(), {
      triggerElement: element,
    });

  return (
    <a
      href="#item"
      onFocus={({ currentTarget }) => show(currentTarget)}
      onMouseEnter={({ currentTarget }) => show(currentTarget)}
      onClick={(event) => event.preventDefault()}
    >
      Item
    </a>
  );
}

function ButtonTrigger() {
  const tooltip = useSharedTooltip();

  return (
    <button
      type="button"
      onMouseEnter={({ currentTarget }) =>
        tooltip?.showTooltip(
          "Item details",
          currentTarget.getBoundingClientRect(),
          {
            triggerElement: currentTarget,
          },
        )
      }
    >
      Item
    </button>
  );
}

const tap = (element: HTMLElement) => {
  fireEvent.pointerDown(element, { pointerType: "touch" });
  fireEvent.mouseEnter(element);
  fireEvent.click(element);
};

const renderTrigger = () =>
  render(
    <SharedTooltipProvider>
      <Trigger />
    </SharedTooltipProvider>,
  );

describe("shared tooltip", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("closes when its trigger is pressed, so it does not stay over the page the trigger opens", () => {
    renderTrigger();

    fireEvent.mouseEnter(screen.getByRole("link", { name: "Item" }));
    act(() => vi.advanceTimersByTime(200));
    expect(screen.getByRole("tooltip")).toHaveTextContent("Item details");

    fireEvent.click(screen.getByRole("link", { name: "Item" }));
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole("tooltip")).not.toHaveAttribute("data-open");
  });

  it("does not open after a press whose focus scheduled it", () => {
    renderTrigger();

    const link = screen.getByRole("link", { name: "Item" });
    fireEvent.focus(link);
    fireEvent.click(link);
    act(() => vi.advanceTimersByTime(1000));

    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("opens on a tap of a trigger that does not navigate and closes on the next tap", () => {
    render(
      <SharedTooltipProvider>
        <ButtonTrigger />
      </SharedTooltipProvider>,
    );

    const button = screen.getByRole("button", { name: "Item" });
    tap(button);
    act(() => vi.advanceTimersByTime(200));
    expect(screen.getByRole("tooltip")).toHaveTextContent("Item details");

    fireEvent.pointerDown(button, { pointerType: "touch" });
    fireEvent.click(button);
    act(() => vi.advanceTimersByTime(1000));
    expect(screen.getByRole("tooltip")).not.toHaveAttribute("data-open");
  });

  it("still closes on a tap of a trigger that navigates", () => {
    renderTrigger();

    tap(screen.getByRole("link", { name: "Item" }));
    act(() => vi.advanceTimersByTime(1000));

    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});
