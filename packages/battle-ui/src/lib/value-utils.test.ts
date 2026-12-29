import { describe, expect, it } from "vitest";
import { roundHpPercentage } from "./value-utils";

describe("roundHpPercentage", () => {
  it("keeps two decimals for non-full hp values", () => {
    expect(roundHpPercentage(96.85)).toBe("96.85");
  });

  it("keeps full and zero hp compact", () => {
    expect(roundHpPercentage(100)).toBe("100");
    expect(roundHpPercentage(0)).toBe("0");
  });
});
