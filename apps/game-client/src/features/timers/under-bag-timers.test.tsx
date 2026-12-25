import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UnderBagTimers } from "./under-bag-timers";

describe("UnderBagTimers", () => {
  afterEach(() => {
    document.body.className = "";
  });

  it("renders into the bottom wrapper portal and stops wheel propagation", () => {
    document.body.innerHTML = `
      <div id="lootlog-root"></div>
      <div class="right-column">
        <div class="inner-wrapper">
          <div class="right-main-column-wrapper">
            <div class="bottom-wrapper"></div>
          </div>
        </div>
      </div>
    `;

    const wheelListener = vi.fn<(event: Event) => void>();
    document
      .querySelector(".right-main-column-wrapper")
      ?.addEventListener("wheel", wheelListener);

    const lootlogRoot = document.getElementById("lootlog-root");

    if (!lootlogRoot) throw new Error("Expected Lootlog root");
    render(
      <UnderBagTimers>
        <span>TimersInPortal</span>
      </UnderBagTimers>,
      { container: lootlogRoot },
    );

    expect(screen.getByText("TimersInPortal")).toBeVisible();

    const timersContainer = screen.getByText("TimersInPortal").parentElement;

    if (!timersContainer) throw new Error("Expected timers portal container");
    fireEvent.wheel(timersContainer);

    expect(wheelListener).not.toHaveBeenCalled();
  });
});
