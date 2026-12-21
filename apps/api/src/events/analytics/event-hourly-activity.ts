import { MARGONEM_TIME_ZONE } from "@lootlog/datetime";
import { DateTime, Schema } from "effect";

const HOUR = 3600000;

const maxBuckets = 31 * 24 + 1;

export const warsawParts = (at: number) =>
  DateTime.toParts(
    DateTime.setZoneNamedUnsafe(DateTime.makeUnsafe(at), MARGONEM_TIME_ZONE),
  );

const firstHour = (ms: number) => Math.floor(ms / HOUR) * HOUR;

function bucketCount(start: number, end: number) {
  const count = Math.ceil((end - firstHour(start)) / HOUR);

  return end > start && count <= maxBuckets ? count : 0;
}

export function hourlyActivity(
  start: Date,
  end: Date,
  intervals: readonly { start: number; end: number }[],
) {
  const size = bucketCount(start.getTime(), end.getTime());

  if (!size) return undefined;
  const first = firstHour(start.getTime());
  const slots = Array.from({ length: size }, () => 0);

  for (const interval of intervals) {
    let cursor = Math.max(start.getTime(), interval.start);
    const stop = Math.min(end.getTime(), interval.end);

    while (cursor < stop) {
      const index = Math.floor((cursor - first) / HOUR);
      const boundary = Math.min(first + (index + 1) * HOUR, stop);
      slots[index] = (slots[index] ?? 0) + boundary - cursor;
      cursor = boundary;
    }
  }

  return slots;
}

export const mapRange = Schema.optionalKey(
  Schema.Tuple([Schema.Finite, Schema.Finite]),
);

export function mapDurationSeconds(
  map: { activeRangeMs?: readonly [number, number] },
  duration: number,
) {
  return map.activeRangeMs
    ? (map.activeRangeMs[1] - map.activeRangeMs[0]) / 1000
    : duration;
}

export function hourlyCoverage() {
  const buckets = new Map<
    number,
    { weekday: number; hour: number; available: number; active: number }
  >();

  return {
    add(
      start: Date,
      end: Date,
      maps: readonly {
        activeMsByHour?: readonly number[];
        activeRangeMs?: readonly [number, number];
      }[],
    ) {
      const from = start.getTime(),
        to = end.getTime();

      const count = bucketCount(from, to);

      if (
        !count ||
        !maps.length ||
        maps.some((map) => map.activeMsByHour?.length !== count)
      )
        return false;
      const first = firstHour(from);
      const cells = [];

      for (let index = 0; index < count; index++) {
        const at = first + index * HOUR;
        let available = 0;
        let active = 0;

        for (const map of maps) {
          const value = map.activeMsByHour?.[index];
          const start = map.activeRangeMs ? from + map.activeRangeMs[0] : from;
          const end = map.activeRangeMs ? from + map.activeRangeMs[1] : to;

          const capacity = Math.max(
            0,
            Math.min(end, at + HOUR) - Math.max(start, at),
          );

          available += capacity;

          if (value === undefined || value < 0 || value > capacity)
            return false;
          active += value;
        }

        cells.push({ at, available, active });
      }

      for (const cell of cells) {
        const { hour, weekDay } = warsawParts(cell.at);
        const weekday = (weekDay + 6) % 7;
        const key = weekday * 24 + hour;

        const bucket = buckets.get(key) ?? {
          weekday,
          hour,
          available: 0,
          active: 0,
        };

        bucket.available += cell.available;
        bucket.active += cell.active;
        buckets.set(key, bucket);
      }

      return true;
    },
    rows: () =>
      Array.from(buckets.values(), (row) => ({
        weekday: row.weekday,
        hour: row.hour,
        availableSeconds: Math.round(row.available / 1000),
        activeSeconds: Math.round(row.active / 1000),
      })).filter((row) => row.availableSeconds > 0),
  };
}
