import { describe, expect, it } from "vitest";
import { findWikiSection } from "./wiki-navigation";

describe("findWikiSection", () => {
  it.each([
    ["/", "/"],
    ["/simulator", "/simulator"],
    ["/simulator/opponent/skills", "/simulator"],
    ["/simulator/build-finder", "/simulator/build-finder"],
    ["/simulator/build-finder/results/abc", "/simulator/build-finder"],
    ["/items/miecz-123", "/items"],
    ["/item-creator/items/900000000001", "/item-creator"],
  ])("marks the deepest section containing %s", (pathname, section) => {
    expect(findWikiSection(pathname)?.link.to).toBe(section);
  });

  it("marks no section for a page outside the navigation", () => {
    expect(findWikiSection("/moderation")).toBeUndefined();
  });
});
