export const getEntranceClosesAt = (
  killSeconds: number | undefined,
  current: number | undefined,
  now?: number,
): number | undefined =>
  killSeconds !== undefined && killSeconds > 0
    ? (now ?? Date.now()) + killSeconds * 1000
    : current;
