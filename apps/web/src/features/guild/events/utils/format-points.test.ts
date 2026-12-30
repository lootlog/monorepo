import { describe, expect, it } from "vitest";
import { formatPoints, formatSignedPoints } from "./format-points";

describe("formatPoints", () => {
  it("rounds to hundredths without trailing zeros", () => {
    expect(formatPoints(-2)).toBe("-2");
    expect(formatPoints(1.5)).toBe("1.5");
    expect(formatPoints(1.234)).toBe("1.23");
    expect(formatPoints(1.235)).toBe("1.24");
    expect(formatPoints(1.999)).toBe("2");
  });
});

describe("formatSignedPoints", () => {
  it("prefixes only positive values with a plus sign", () => {
    expect(formatSignedPoints(1.5)).toBe("+1.5");
    expect(formatSignedPoints(0)).toBe("0");
    expect(formatSignedPoints(-0.25)).toBe("-0.25");
  });
});
