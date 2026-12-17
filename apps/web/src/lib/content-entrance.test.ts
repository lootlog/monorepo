// @vitest-environment happy-dom

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from "vitest";
import { startContentEntrance } from "./content-entrance";

const nextMutations = (root: Node) =>
  new Promise<void>((resolve) => {
    const observer = new MutationObserver(() => {
      observer.disconnect();
      resolve();
    });

    observer.observe(root, { childList: true, subtree: true });
  });

const revealPlaceholder = (placeholder: Element) => {
  placeholder.dispatchEvent(
    new AnimationEvent("animationstart", {
      animationName: "placeholder-in",
      bubbles: true,
    }),
  );
};

const mountSection = () => {
  const root = document.createElement("div");
  const section = document.createElement("section");
  const placeholder = document.createElement("div");

  section.append(placeholder);
  root.append(section);
  document.body.append(root);
  startContentEntrance(root);

  return { root, placeholder, section };
};

describe("content entrance", () => {
  let animate: MockInstance<HTMLElement["animate"]>;

  beforeEach(() => {
    animate = vi
      .spyOn(HTMLElement.prototype, "animate")
      .mockReturnValue(new Animation());
  });

  afterEach(() => {
    document.body.replaceChildren();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const animatedProperties = () =>
    animate.mock.calls.map(([keyframes], index) => [
      animate.mock.contexts[index],
      Array.isArray(keyframes)
        ? Object.keys(keyframes[0] ?? {}).find((key) => key !== "offset")
        : undefined,
    ]);

  it("fades in content that replaces a placeholder the player saw, without moving it", async () => {
    const { root, placeholder, section } = mountSection();
    const content = document.createElement("article");

    revealPlaceholder(placeholder);
    const handedOff = nextMutations(root);
    placeholder.replaceWith(content);
    await handedOff;

    expect(animatedProperties()).toEqual([[content, "opacity"]]);
    expect(section.contains(content)).toBe(true);
  });

  it("shows content at once when its placeholder never became visible", async () => {
    const { root, placeholder } = mountSection();

    const handedOff = nextMutations(root);
    placeholder.replaceWith(document.createElement("article"));
    await handedOff;

    expect(animate).not.toHaveBeenCalled();
  });

  it("leaves content elsewhere alone while a placeholder is still loading", async () => {
    const { root, placeholder, section } = mountSection();

    revealPlaceholder(placeholder);
    const inserted = nextMutations(root);
    section.before(document.createElement("aside"));
    await inserted;

    expect(animate).not.toHaveBeenCalled();
  });

  it("shows content at once when the player prefers reduced motion", async () => {
    vi.stubGlobal(
      "matchMedia",
      (query: string) =>
        ({
          addEventListener: vi.fn(),
          addListener: vi.fn(),
          dispatchEvent: vi.fn(() => true),
          matches: true,
          media: query,
          onchange: null,
          removeEventListener: vi.fn(),
          removeListener: vi.fn(),
        }) satisfies MediaQueryList,
    );

    const { root, placeholder } = mountSection();

    revealPlaceholder(placeholder);
    const handedOff = nextMutations(root);
    placeholder.replaceWith(document.createElement("article"));
    await handedOff;

    expect(animate).not.toHaveBeenCalled();
  });
});
