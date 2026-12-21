import { mergeIntervals } from "@lootlog/domain/scoring-presence";

export type PresenceLog = {
  mapId: string;
  memberId: number;
  startedAt: Date;
  endedAt: Date | null;
  isAfk: boolean;
  eligible: boolean;
  characterId?: number | null;
};

export function presenceTotals(
  logs: ReadonlyArray<Pick<PresenceLog, "startedAt" | "endedAt" | "isAfk">>,
  start: Date | undefined,
  end: Date,
) {
  const active = [];
  const all: Array<{ start: number; end: number }> = [];

  for (const log of logs) {
    const interval = {
      start: Math.max(start?.getTime() ?? -Infinity, log.startedAt.getTime()),
      end: Math.min(end.getTime(), log.endedAt?.getTime() ?? Infinity),
    };

    if (interval.start >= interval.end) continue;
    all.push(interval);

    if (!log.isAfk) active.push(interval);
  }

  const elapsed = (intervals: typeof all) =>
    intervals.reduce((sum, interval) => sum + interval.end - interval.start, 0);

  const total = elapsed(mergeIntervals(all));
  const activeIntervals = mergeIntervals(active);
  const activeMs = elapsed(activeIntervals);
  const afk = total - activeMs;

  return {
    activeMs,
    activeIntervals,
    timeSeconds: Math.round(total / 1000),
    afkSeconds: Math.round(afk / 1000),
    afkPercentage: total ? Math.round((afk / total) * 10000) / 100 : 0,
    wasPresent: total > 0,
  };
}

type ActiveEdge = {
  time: number;
  delta: number;
  mapId: string;
  characterId: number | null;
};

function changeCount<Key>(counts: Map<Key, number>, key: Key, delta: number) {
  const next = (counts.get(key) ?? 0) + delta;

  if (next > 0) counts.set(key, next);
  else counts.delete(key);
}

export function guardCoverageEdges(
  logs: readonly PresenceLog[],
  intervals: readonly { mapId: string; start: number; end: number }[],
) {
  const edges: ActiveEdge[] = [];

  const byMap = Map.groupBy(
    logs.filter((log) => log.eligible && !log.isAfk),
    (log) => log.mapId,
  );

  for (const [mapId, rows] of Map.groupBy(intervals, (row) => row.mapId)) {
    const active = mergeIntervals(rows);
    let i = 0;

    for (const log of (byMap.get(mapId) ?? []).toSorted(
      (a, b) => a.startedAt.getTime() - b.startedAt.getTime(),
    )) {
      const from = log.startedAt.getTime();
      const until = log.endedAt?.getTime() ?? Infinity;

      while (i < active.length && (active[i]?.end ?? Infinity) <= from) i++;

      for (let j = i; j < active.length; j++) {
        const guard = active[j];

        if (!guard || guard.start >= until) break;
        const start = Math.max(guard.start, from);
        const end = Math.min(guard.end, until);

        if (start >= end) continue;
        const characterId = log.characterId ?? null;
        edges.push(
          { mapId, characterId, time: start, delta: 1 },
          { mapId, characterId, time: end, delta: -1 },
        );
      }
    }
  }

  return edges;
}

export function peakGuardCoverage(edges: ActiveEdge[]) {
  const characters = new Map<number, number>();
  const maps = new Map<string, number>();

  let concurrentMaps = 0,
    concurrentCharacters = 0;

  for (const edge of edges.sort(
    (a, b) => a.time - b.time || a.delta - b.delta,
  )) {
    changeCount(maps, edge.mapId, edge.delta);

    if (edge.characterId !== null)
      changeCount(characters, edge.characterId, edge.delta);
    concurrentMaps = Math.max(concurrentMaps, maps.size);
    concurrentCharacters = Math.max(concurrentCharacters, characters.size);
  }

  return { concurrentMaps, concurrentCharacters };
}
