import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import { groupBy, median } from "es-toolkit";
import { DateTime } from "effect";
import type { KillHistoryEntry } from "@lootlog/client/main";

export const hourBands = [0, 4, 8, 12, 16, 20] as const;

export function killActivity<
  T extends Pick<KillHistoryEntry, "killedAt" | "outcome">,
>(items: T[], bounds?: { from: string; to: string }) {
  const earliest = bounds ? Date.parse(bounds.from) : -Infinity;
  const latest = bounds ? Date.parse(bounds.to) : Infinity;

  const sample = items.filter(
    (item) =>
      Date.parse(item.killedAt) >= earliest &&
      Date.parse(item.killedAt) < latest,
  );

  const confirmed = sample.filter((item) => item.outcome === "KILL");
  const effort = sample.filter((item) => item.outcome === "EFFORT").length;

  const grouped = groupBy(confirmed, (item) => {
    const local = DateTime.toParts(
      DateTime.setZoneNamedUnsafe(
        DateTime.makeUnsafe(item.killedAt),
        MARGONEM_TIME_ZONE,
      ),
    );

    const mondayFirst = (local.weekDay + 6) % 7;

    return mondayFirst * hourBands.length + Math.floor(local.hour / 4);
  });

  const cells = Array.from({ length: 7 }, (_, day) =>
    hourBands.map((hour, index) => {
      const key = day * hourBands.length + index;

      return { hour, key, items: grouped[key] ?? [] };
    }),
  );

  const peak = Math.max(0, ...cells.flat().map((cell) => cell.items.length));

  return {
    confirmed,
    cells,
    peak,
    effort,
    count: confirmed.length,
    unknown: sample.length - confirmed.length - effort,
    sample: sample.length,
  };
}

export function observedIntervals(
  items: Pick<KillHistoryEntry, "heroNpcId" | "killNumber" | "killedAt">[],
) {
  const newer = new Map<string, (typeof items)[number]>();
  const durations = [];

  for (const entry of items) {
    const following = newer.get(entry.heroNpcId);
    newer.set(entry.heroNpcId, entry);

    if (!following || following.killNumber !== entry.killNumber + 1) continue;

    const seconds =
      (Date.parse(following.killedAt) - Date.parse(entry.killedAt)) / 1000;

    if (seconds > 0) durations.push(seconds);
  }

  return durations.length
    ? {
        count: durations.length,
        min: Math.min(...durations),
        max: Math.max(...durations),
        median: median(durations),
      }
    : null;
}
