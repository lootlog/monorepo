import { describe, expect, it } from "vitest";
import { isHeroTrackersEvent } from "./hero-trackers";

describe("Tropiciele Herosów", () => {
  it("tells its editions from other events, which carry a year", () => {
    expect(isHeroTrackersEvent("Dzień Młodego Smoka")).toBe(true);
    expect(isHeroTrackersEvent("Dzień Koźca Mąciciela Ścieżek")).toBe(true);
    expect(isHeroTrackersEvent("Dzień Chłopaka 2026 r.")).toBe(false);
    expect(isHeroTrackersEvent("Halloween 2026 r.")).toBe(false);
  });
});
