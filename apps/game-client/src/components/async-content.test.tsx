import { fireEvent, render, screen } from "@testing-library/react";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AsyncContent } from "./async-content";

describe("AsyncContent", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("hides empty content and delays the spinner for each new request", () => {
    vi.useFakeTimers();

    const content = (isLoading: boolean) => (
      <AsyncContent
        error={null}
        errorLabel="Load failed"
        isLoading={isLoading}
        loadingLabel="Loading"
        retryLabel="Retry"
      >
        <div>No results</div>
      </AsyncContent>
    );

    const { rerender } = render(content(true));
    const spinner = () => screen.getByRole("status").querySelector("svg");

    expect(screen.getByRole("status")).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("No results")).not.toBeInTheDocument();

    act(() => vi.advanceTimersByTime(100));
    expect(spinner()).toBeNull();
    rerender(content(false));
    expect(screen.getByText("No results")).toBeVisible();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    rerender(content(true));
    act(() => vi.advanceTimersByTime(100));
    expect(spinner()).toBeNull();
    act(() => vi.advanceTimersByTime(100));
    expect(spinner()).toBeVisible();

    rerender(content(false));
    expect(screen.getByText("No results")).toBeVisible();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows a retry action when loading fails without content", () => {
    const onRetry = vi.fn<() => void>();

    render(
      <AsyncContent
        error={new Error("network")}
        errorLabel="Load failed"
        isLoading={false}
        loadingLabel="Loading"
        onRetry={onRetry}
        retryLabel="Retry"
      >
        <div>Content</div>
      </AsyncContent>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));

    expect(screen.getByText("Load failed")).toBeVisible();
    expect(onRetry).toHaveBeenCalledOnce();
    expect(screen.queryByText("Content")).not.toBeInTheDocument();
  });
});
