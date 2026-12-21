import { describe, expect, it } from "vitest";
import { getFixedT, useTranslation } from "./translation";

describe("translation", () => {
  it("picks the Polish plural form for the count", () => {
    const t = getFixedT("timers");

    expect(
      [1, 2, 5, 22].map((count) => t("tooltip.mapOccupied", { count })),
    ).toEqual([
      "1 gracz Lootloga na mapie",
      "2 graczy Lootloga na mapie",
      "5 graczy Lootloga na mapie",
      "22 graczy Lootloga na mapie",
    ]);
  });

  it("resolves a key through its prefix, the listed namespaces and the root", () => {
    expect(getFixedT("timers")("common:actions.cancel")).toBe("Anuluj");
    expect(useTranslation(["timers", "common"]).t("actions.cancel")).toBe(
      "Anuluj",
    );
    expect(getFixedT()("common.actions.cancel")).toBe("Anuluj");
    expect(getFixedT("timers")("actions.cancel", { ns: "common" })).toBe(
      "Anuluj",
    );
  });

  it("falls back to the default value, then to the key, without reading another namespace", () => {
    const t = getFixedT("timers");

    expect(t("actions.cancel")).toBe("actions.cancel");
    expect(t("missing.key", { defaultValue: "Brak {{name}}", name: "X" })).toBe(
      "Brak X",
    );
    expect(t("12:30")).toBe("12:30");
  });
});
