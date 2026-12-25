import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { cleanStores } from "nanostores";
import { afterAll, afterEach, vi } from "vitest";

afterEach(() => {
  cleanup();
});

afterAll(async () => {
  const { authClient } = await import("@/lib/auth-client");
  const session = authClient.$store?.atoms?.session;

  if (session) cleanStores(session);
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: vi.fn<Window["matchMedia"]>().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn<MediaQueryList["addListener"]>(),
    removeListener: vi.fn<MediaQueryList["removeListener"]>(),
    addEventListener: vi.fn<MediaQueryList["addEventListener"]>(),
    removeEventListener: vi.fn<MediaQueryList["removeEventListener"]>(),
    dispatchEvent: vi
      .fn<MediaQueryList["dispatchEvent"]>()
      .mockReturnValue(true),
  })),
});

class ResizeObserverMock implements ResizeObserver {
  readonly callback: ResizeObserverCallback;

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }

  observe = vi.fn<ResizeObserver["observe"]>();
  unobserve = vi.fn<ResizeObserver["unobserve"]>();
  disconnect = vi.fn<ResizeObserver["disconnect"]>();
}

global.ResizeObserver = ResizeObserverMock;

if (typeof HTMLElement.prototype.getAnimations === "undefined") {
  HTMLElement.prototype.getAnimations = () => [];
}

Object.defineProperty(window, "scrollTo", {
  writable: true,
  value: vi.fn<Window["scrollTo"]>(),
});

Object.defineProperty(window, "localStorage", {
  configurable: true,
  value: globalThis.localStorage,
});

afterEach(() => {
  sessionStorage.clear();
});
