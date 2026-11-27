import { describe, expect, it } from "bun:test";
import { isWrappedCurrent } from "./user-wrapped-operations.js";

describe("isWrappedCurrent", () => {
  it("recomputes a result older than a day while the year lasts", () => {
    const computedAt = new Date("2026-12-17T10:00:00.000Z");

    expect(
      isWrappedCurrent(computedAt, 2026, new Date("2026-12-18T09:59:00.000Z")),
    ).toBe(true);
    expect(
      isWrappedCurrent(computedAt, 2026, new Date("2026-12-18T10:01:00.000Z")),
    ).toBe(false);
  });

  it("keeps a result computed after the Warsaw year ended for good", () => {
    expect(
      isWrappedCurrent(
        new Date("2026-12-31T23:00:00.000Z"),
        2026,
        new Date("2028-03-01T00:00:00.000Z"),
      ),
    ).toBe(true);
    expect(
      isWrappedCurrent(
        new Date("2026-12-31T22:59:00.000Z"),
        2026,
        new Date("2027-01-02T00:00:00.000Z"),
      ),
    ).toBe(false);
  });
});
