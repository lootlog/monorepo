type OnlineDay = {
  date: string;
  onlineSeconds: number | null;
  partial?: boolean;
};

type KillDay = { date: string; kills: number | null; partial?: boolean };

export function summarizePlayTime(
  onlineDays: readonly OnlineDay[],
  killDays: readonly KillDay[],
) {
  const killsByDate = new Map(killDays.map((day) => [day.date, day]));
  let totalSeconds = 0;
  let playedDays = 0;
  let ratedSeconds = 0;
  let ratedKills = 0;
  let knownDays = 0;

  const points = onlineDays.map(({ date, onlineSeconds, partial }) => {
    const day = killsByDate.get(date);
    const kills = day?.kills ?? null;

    if (onlineSeconds !== null) knownDays++;

    if (onlineSeconds !== null && onlineSeconds > 0) {
      totalSeconds += onlineSeconds;
      playedDays++;

      if (!partial && !day?.partial && kills !== null) {
        ratedSeconds += onlineSeconds;
        ratedKills += kills;
      }
    }

    return { date, seconds: onlineSeconds, kills };
  });

  return {
    points,
    totalSeconds: knownDays ? totalSeconds : null,
    playedDays,
    averageSeconds: playedDays ? totalSeconds / playedDays : null,
    killsPerHour: ratedSeconds ? ratedKills / (ratedSeconds / 3600) : null,
  };
}
