import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { createGuildPreferencesTest } from "@/test/guild-preferences-test";
import { QueryClientProvider } from "@tanstack/react-query";
import { useWindowsStore } from "@/store/windows.store";
import { QuickAccess } from "./quick-access";

describe("QuickAccess", () => {
  beforeEach(() => {
    useWindowsStore.setState((state) => ({
      ...state,
      "quick-access": {
        ...state["quick-access"],
        open: true,
        collapsed: false,
      },
      windowFocusHistory: [],
    }));
  });

  it("renders when quick access is open", () => {
    const fixture = createGuildPreferencesTest();
    render(
      <QueryClientProvider client={fixture.queryClient}>
        <QuickAccess />
      </QueryClientProvider>,
    );

    expect(screen.getByText("Lootlog")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Timery" })).toBeInTheDocument();
  });

  it("does not render when quick access is closed", () => {
    useWindowsStore.setState((state) => ({
      ...state,
      "quick-access": {
        ...state["quick-access"],
        open: false,
      },
    }));

    const fixture = createGuildPreferencesTest();
    render(
      <QueryClientProvider client={fixture.queryClient}>
        <QuickAccess />
      </QueryClientProvider>,
    );

    expect(screen.queryByText("Lootlog")).not.toBeInTheDocument();
  });

  it("collapses to the connection state and expands back to the saved size", async () => {
    const user = userEvent.setup();
    useWindowsStore
      .getState()
      .setSize("quick-access", { width: 340, height: 84 });
    const fixture = createGuildPreferencesTest();

    render(
      <QueryClientProvider client={fixture.queryClient}>
        <QuickAccess />
      </QueryClientProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Zwiń pasek" }));

    expect(
      screen.queryByRole("button", { name: "Timery" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rozwiń pasek" })).toHaveFocus();
    expect(
      document.querySelector("[data-ll-window-resize-handle]"),
    ).not.toBeInTheDocument();
    expect(useWindowsStore.getState()["quick-access"]).toMatchObject({
      collapsed: true,
      size: { width: 340, height: 84 },
    });

    await user.click(screen.getByRole("button", { name: "Rozwiń pasek" }));

    const quickAccessWindow = document.querySelector<HTMLElement>(
      '[data-ll-draggable-window="quick-access"]',
    );

    expect(screen.getByRole("button", { name: "Timery" })).toBeInTheDocument();
    expect(quickAccessWindow?.style.width).toBe("340px");
    expect(quickAccessWindow?.style.height).toBe("84px");
  });
});
