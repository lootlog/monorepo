import { expect, it } from "bun:test";
import { eventRankingPeriod } from "./event-ranking-period.js";

it("keeps a spring clock-change week aligned to Polish Monday boundaries", () => {
  expect(
    eventRankingPeriod("WEEKLY", Date.parse("2026-03-29T21:59:59Z")),
  ).toEqual({
    from: "2026-03-22T23:00:00.000Z",
    to: "2026-03-29T22:00:00.000Z",
  });
});

it("selects the final complete month when the event ends at local midnight", () => {
  expect(
    eventRankingPeriod(
      "MONTHLY",
      Date.parse("2026-05-04T00:00:00Z"),
      "2026-03-31T22:00:00Z",
    ),
  ).toEqual({
    from: "2026-02-28T23:00:00.000Z",
    to: "2026-03-31T22:00:00.000Z",
  });
});
