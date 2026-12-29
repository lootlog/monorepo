import { describe, it, expect } from "vitest";
import { parseMsToTime } from "@lootlog/datetime";

describe("parseMsToTime", () => {
  it("should convert milliseconds to HH:MM:SS format", () => {
    expect(parseMsToTime(0)).toBe("00:00:00");
    expect(parseMsToTime(1000)).toBe("00:00:01");
    expect(parseMsToTime(60000)).toBe("00:01:00");
    expect(parseMsToTime(3600000)).toBe("01:00:00");
  });

  it("should handle large hour values", () => {
    expect(parseMsToTime(36000000)).toBe("10:00:00");
    expect(parseMsToTime(86400000)).toBe("24:00:00");
  });

  it("should preserve negative time values", () => {
    expect(parseMsToTime(-1000)).toBe("-00:00:01");
    expect(parseMsToTime(-3661000)).toBe("-01:01:01");
  });
});
