import type { EventRankingEntryResponseDto } from "@lootlog/client/main";

export function periodResults(
  data: EventRankingEntryResponseDto[],
  target?: string,
) {
  const byMember = new Map<
    number,
    {
      name: string;
      id: number;
      points: number;
      seconds: number;
      shifts: number;
    }
  >();

  let points = 0;
  let seconds = 0;

  for (const row of data) {
    if (target && row.heroNpcName !== target) continue;

    const current = byMember.get(row.memberId) ?? {
      name: row.member.name,
      id: row.memberId,
      points: 0,
      seconds: 0,
      shifts: 0,
    };

    current.points += row.totalPoints;
    current.seconds += row.totalTimeSeconds;
    current.shifts += row.totalKills;
    points += row.totalPoints;
    seconds += row.totalTimeSeconds;
    byMember.set(row.memberId, current);
  }

  return {
    points,
    seconds,
    rows: Array.from(byMember.values()).sort(
      (a, b) => b.points - a.points || b.seconds - a.seconds,
    ),
  };
}
