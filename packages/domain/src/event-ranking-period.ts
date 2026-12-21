import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import { DateTime } from "effect";

export const EVENT_RANKING_PERIODS = ["LIFETIME", "WEEKLY", "MONTHLY"] as const;

export type EventRankingPeriod = (typeof EVENT_RANKING_PERIODS)[number];

export function eventRankingPeriod(
  period: EventRankingPeriod,
  now: number,
  endsAt?: string | null,
  offset = 0,
) {
  if (period === "LIFETIME") return;

  const instant = DateTime.makeUnsafe(
    Math.min(now, endsAt ? Date.parse(endsAt) - 1 : Infinity),
  );

  const zoned = DateTime.setZoneNamedUnsafe(instant, MARGONEM_TIME_ZONE);

  const start = DateTime.startOf(
    zoned,
    period === "MONTHLY" ? "month" : "week",
    { weekStartsOn: 1 },
  );

  const boundary = (shift: number) =>
    DateTime.formatIso(
      DateTime.add(
        start,
        period === "MONTHLY" ? { months: shift } : { weeks: shift },
      ),
    );

  return { from: boundary(offset), to: boundary(offset + 1) };
}
