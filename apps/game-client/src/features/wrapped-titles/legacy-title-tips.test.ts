// @vitest-environment happy-dom
import { installLegacyMap } from "@/test/legacy-map";
import { legacyTitleTipsOf, NO_TITLE_TARGETS } from "./legacy-title-tips";

const SPRITE = { url: "sprite.png", width: 128, height: 192 };

afterEach(() => {
  legacyTitleTipsOf()?.setTargets(NO_TITLE_TARGETS);
  vi.useRealTimers();
});

describe("titles on the SI map", () => {
  it("keeps the title only in the player's tooltip while the game rebuilds it", () => {
    vi.useFakeTimers();
    const map = installLegacyMap();
    const placement = { sprite: SPRITE, rx: 5, ry: 5 };
    map.addOther("42", placement).setAttribute("tip", "<b>Gracz</b>");

    const tips = legacyTitleTipsOf();
    tips?.setTargets({ hero: null, others: new Map([["42", "Kosiarka"]]) });

    const shown = () => document.getElementById("other42");

    expect(shown()?.textContent).toBe("");
    expect(shown()?.getAttribute("tip")).toContain("Kosiarka");

    map.removeOther("42");
    map.addOther("42", placement).setAttribute("tip", "<b>Gracz</b>");
    vi.advanceTimersByTime(1000);
    vi.advanceTimersByTime(1000);

    expect(shown()?.textContent).toBe("");
    expect(shown()?.getAttribute("tip")?.split("Kosiarka")).toHaveLength(2);

    tips?.setTargets(NO_TITLE_TARGETS);

    expect(shown()?.getAttribute("tip")).toBe("<b>Gracz</b>");
    map.dispose();
  });
});
