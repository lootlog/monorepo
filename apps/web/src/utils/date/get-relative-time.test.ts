import { expect, test } from "vitest";
import { getRelativeTime } from "./get-relative-time";

const now = Date.UTC(2026, 11, 17, 12);

test.each([
  [-30_000, "30 sekund temu"],
  [-45 * 60_000, "45 minut temu"],
  [-3 * 3_600_000, "3 godziny temu"],
  [-5 * 86_400_000, "5 dni temu"],
  [10 * 60_000, "za 10 minut"],
])("describes %i ms from now in the largest whole unit", (offset, expected) => {
  expect(getRelativeTime(now + offset, now)).toBe(expected);
});
