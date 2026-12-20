import { afterEach, describe, expect, it, vi } from "vitest";
import type { Other } from "@lootlog/margonem/others";
import { characterTooltipSections } from "./registry";

const OTHER: Other = {
  d: {
    account: 1,
    icon: "other.gif",
    id: "1",
    lvl: 300,
    nick: "Other",
    prof: "w",
  },
};

const render = () =>
  characterTooltipSections.render({ character: OTHER, interface: "ni" });

describe("characterTooltipSections", () => {
  afterEach(() => {
    characterTooltipSections.clear();
    vi.restoreAllMocks();
  });

  it("joins sections in registration order and skips empty or failing ones", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    characterTooltipSections.register(() => "first");
    characterTooltipSections.register(() => undefined);
    characterTooltipSections.register(() => {
      throw new Error("broken");
    });
    characterTooltipSections.register(() => "second");

    expect(render()).toBe("firstsecond");
  });

  it("keeps a newer section when an older registration is cleaned up", () => {
    const cleanupOlder = characterTooltipSections.register(() => "older");
    characterTooltipSections.register(() => "newer");

    cleanupOlder();

    expect(render()).toBe("newer");
  });
});
