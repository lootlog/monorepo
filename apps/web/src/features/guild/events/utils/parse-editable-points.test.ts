import { describe, expect, it } from "vitest";
import { parseEditablePoints } from "./parse-editable-points";

describe("parseEditablePoints", () => {
  it("accepts signed fractional corrections with either decimal separator", () => {
    expect(parseEditablePoints("1.75")).toBe(1.75);
    expect(parseEditablePoints(" +2,75 ")).toBe(2.75);
    expect(parseEditablePoints("-0.25")).toBe(-0.25);
  });

  it("rejects invalid values", () => {
    expect(parseEditablePoints("Infinity")).toBeNull();
    expect(parseEditablePoints("2abc")).toBeNull();
    expect(parseEditablePoints("  ")).toBeNull();
  });
});
