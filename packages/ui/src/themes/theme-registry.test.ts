// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";
import {
  CAT_THEME_VARIANTS,
  DEFAULT_THEME_ID,
  THEME_CATALOG,
  THEME_CLASS_IDS,
} from "./catalog";
import { BUILT_IN_THEME_IDS } from "@lootlog/schema/custom-theme";
import {
  applyThemeClassToRoot,
  getThemeFamily,
  getRootResolvedTheme,
  resolveThemeClass,
} from "./resolver";

describe("theme registry", () => {
  it("covers every supported theme in the catalog", () => {
    expect(THEME_CATALOG.map((theme) => theme.name)).toEqual(
      BUILT_IN_THEME_IDS,
    );
  });

  it("classifies cat themes and rukia correctly", () => {
    expect(getThemeFamily("default")).toBe("standard");
    expect(getThemeFamily("rukia")).toBe("rukia");
    expect(getThemeFamily("cat-random")).toBe("cat");
    expect(getThemeFamily("cat-blue")).toBe("cat");
    expect(getThemeFamily("cat-purple")).toBe("cat");
  });

  it("keeps the existing cat variant when resolving cat-random", () => {
    expect(resolveThemeClass("cat-random", "cat-blue")).toBe("cat-blue");
  });

  it("returns a concrete cat variant for cat-random without an existing variant", () => {
    expect(CAT_THEME_VARIANTS).toContain(resolveThemeClass("cat-random"));
  });

  it.each(THEME_CLASS_IDS)(
    "switches default → %s → default without leaking theme classes",
    (theme) => {
      const root = document.createElement("html");
      root.classList.add("light", "theme-ready");

      for (const requested of [DEFAULT_THEME_ID, theme, DEFAULT_THEME_ID]) {
        applyThemeClassToRoot({
          root,
          resolvedTheme: resolveThemeClass(requested),
        });

        expect(root.classList.contains("dark")).toBe(true);
        expect(root.classList.contains("light")).toBe(false);
        expect(root.classList.contains("theme-ready")).toBe(true);
        expect(root.style.colorScheme).toBe("dark");
        expect(getRootResolvedTheme(root)).toBe(requested);
        expect(
          THEME_CLASS_IDS.filter((id) => root.classList.contains(id)),
        ).toEqual([requested]);
      }
    },
  );
});
