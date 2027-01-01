import { act } from "@testing-library/react";
import { vi, onTestFinished } from "vitest";

export function controlLayout() {
  const observers = new Map<ResizeObserver, ResizeObserverCallback>();

  class LayoutObserver implements ResizeObserver {
    constructor(private readonly callback: ResizeObserverCallback) {}

    observe() {
      observers.set(this, this.callback);
    }

    unobserve() {
      this.disconnect();
    }

    disconnect() {
      observers.delete(this);
    }
  }

  vi.stubGlobal("ResizeObserver", LayoutObserver);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });

  return () => {
    act(() => {
      for (const [observer, callback] of observers) callback([], observer);
    });
  };
}
