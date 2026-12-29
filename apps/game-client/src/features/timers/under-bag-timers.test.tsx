import { fireEvent, render, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UnderBagTimers } from "./under-bag-timers";

describe("UnderBagTimers", () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it("renders into the bottom wrapper portal and stops wheel propagation", () => {
    document.body.innerHTML = `
      <div id="lootlog-root"></div>
      <div class="right-column">
        <div class="inner-wrapper">
          <div class="right-main-column-wrapper">
            <div class="bottom-wrapper"><span>Inventory</span></div>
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

    const bottom = document.querySelector<HTMLElement>(".bottom-wrapper");

    if (!bottom) throw new Error("Expected inventory wrapper");
    const inventory = within(bottom);
    const timers = inventory.getByText("TimersInPortal");
    expect(timers).toBeVisible();
    fireEvent.wheel(inventory.getByText("Inventory"));
    expect(wheelListener).toHaveBeenCalledOnce();
    fireEvent.wheel(timers);
    expect(wheelListener).toHaveBeenCalledOnce();
  });
});
