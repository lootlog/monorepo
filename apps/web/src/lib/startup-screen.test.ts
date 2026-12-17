// @vitest-environment happy-dom

import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { holdElementAnimations } from "@/lib/testing/animations";
import { releaseStartupScreenOnFirstResolve } from "./startup-screen";

let exitAnimations: ReturnType<typeof holdElementAnimations>;

const showStartupScreen = () => {
  const screen = document.createElement("div");

  screen.id = "startup-screen";
  screen.append(document.createElement("div"));
  document.body.append(screen);

  return screen;
};

const createAppRouter = (beforeLoad: () => Promise<void>) =>
  createRouter({
    routeTree: createRootRoute({ beforeLoad }),
    history: createMemoryHistory(),
  });

describe("startup screen", () => {
  beforeEach(() => {
    exitAnimations = holdElementAnimations();
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
  });

  it("covers the app until its first navigation resolves", async () => {
    const screen = showStartupScreen();
    let finishLoading = () => {};

    let markLoadStarted = () => {};

    const loadStarted = new Promise<void>((resolve) => {
      markLoadStarted = resolve;
    });

    const router = createAppRouter(() => {
      markLoadStarted();

      return new Promise((resolve) => (finishLoading = resolve));
    });

    releaseStartupScreenOnFirstResolve(router);

    const navigation = router.load();

    await loadStarted;
    exitAnimations.finish();
    expect(screen.isConnected).toBe(true);

    finishLoading();
    await navigation;
    exitAnimations.finish();

    expect(screen.isConnected).toBe(false);
  });

  it("gets out of the way of a failed first navigation", async () => {
    const screen = showStartupScreen();

    const router = createAppRouter(() =>
      Promise.reject(new Error("session unavailable")),
    );

    releaseStartupScreenOnFirstResolve(router);
    await router.load();
    exitAnimations.finish();

    expect(screen.isConnected).toBe(false);
  });
});
