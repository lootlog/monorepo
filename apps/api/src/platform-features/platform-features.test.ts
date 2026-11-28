import { describe, expect, it } from "bun:test";
import { featuresAvailable } from "./platform-features.js";

describe("featuresAvailable", () => {
  it("shows a switched-off feature to platform administrators only", () => {
    expect(featuresAvailable(new Set(), false)).toEqual([]);
    expect(featuresAvailable(new Set(), true)).toEqual(["wrapped"]);
  });

  it("shows a switched-on feature to everyone", () => {
    expect(featuresAvailable(new Set(["wrapped"]), false)).toEqual(["wrapped"]);
  });
});
