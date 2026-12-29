type TrackingWindowInterval = {
  start: Date;
  end: Date;
};

export function clipToWindow(params: {
  start: Date;
  end: Date | null;
  windowStart: Date;
  windowEnd: Date;
}): TrackingWindowInterval {
  const effectiveEnd = params.end ?? params.windowEnd;

  return {
    start: new Date(
      Math.max(params.start.getTime(), params.windowStart.getTime()),
    ),
    end: new Date(Math.min(effectiveEnd.getTime(), params.windowEnd.getTime())),
  };
}

export function clipToWindowSeconds(params: {
  start: Date;
  end: Date | null;
  windowStart: Date;
  windowEnd: Date;
}): number {
  const { start, end } = clipToWindow(params);

  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 1000));
}

export function clipIntervalToWindow(params: {
  start: Date;
  end: Date;
  windowStart: Date;
  windowEnd: Date;
}): TrackingWindowInterval | null {
  const clippedStart =
    params.start > params.windowStart ? params.start : params.windowStart;

  const clippedEnd =
    params.end < params.windowEnd ? params.end : params.windowEnd;

  if (clippedEnd < clippedStart) {
    return null;
  }

  return { start: clippedStart, end: clippedEnd };
}

export function getTrackingWindowStartTime(params: {
  killedAt: Date;
  minSpawnTimeAtKill: Date;
}): Date {
  return params.minSpawnTimeAtKill > params.killedAt
    ? params.killedAt
    : params.minSpawnTimeAtKill;
}

export function getTrackingWindowDurationSeconds(params: {
  killedAt: Date;
  minSpawnTimeAtKill: Date;
}): number {
  const trackingWindowStartTime = getTrackingWindowStartTime(params);

  return Math.max(
    0,
    Math.floor(
      (params.killedAt.getTime() - trackingWindowStartTime.getTime()) / 1000,
    ),
  );
}

export function getEffectiveWindowEndAt(
  killedAt: Date,
  maxSpawnTimeAtKill: Date,
) {
  return killedAt.getTime() <= maxSpawnTimeAtKill.getTime()
    ? killedAt
    : maxSpawnTimeAtKill;
}
