import { type Effect, Option, Schema } from "effect";
import type { makeEventActivityStore } from "./event-activity.repository.js";
import {
  hourlyCoverage,
  warsawParts,
  mapRange,
  mapDurationSeconds,
} from "./event-hourly-activity.js";
import { evidenceSchema } from "../kills/event-attendance.js";

type Store = ReturnType<typeof makeEventActivityStore>;

type Rows<K extends keyof Store> = Effect.Success<ReturnType<Store[K]>>;

type Participant = Rows<"participants">[number];

type Settlement = Rows<"settled">[number];

const decodeMaps = Schema.decodeUnknownOption(
  Schema.Array(
    Schema.Struct({
      mapId: Schema.String,
      mapName: Schema.String,
      coverageSeconds: Schema.Finite,
      activeRangeMs: mapRange,
      activeMsByHour: Schema.optionalKey(Schema.Array(Schema.Finite)),
    }),
  ),
);

const decodeGaps = Schema.decodeUnknownOption(
  Schema.Array(
    Schema.Struct({
      mapId: Schema.String,
      gapType: Schema.Literals(["UNASSIGNED", "UNCOVERED"]),
      durationSeconds: Schema.Finite,
    }),
  ),
);

const decodeEvidence = Schema.decodeUnknownOption(evidenceSchema);

const decodeSpots = Schema.decodeUnknownOption(
  Schema.Array(
    Schema.Struct({
      mapId: Schema.String,
    }),
  ),
);

const createMember = (memberId: number, name: string) => ({
  memberId,
  name,
  windows: 0,
  creditedSeconds: 0,
  creditedSamples: 0,
  activeSeconds: 0,
  activeSamples: 0,
  nightShifts: 0,
  intervalSamples: 0,
  fights: 0,
  fightSamples: 0,
  finds: 0,
  findSamples: 0,
  reliefs: 0,
  longestStreak: 0,
  mostMaps: 0,
  mostCharacters: 0,
  peakSamples: 0,
  lastDay: -Infinity,
  streak: 0,
});

function trackPresence(
  member: ReturnType<typeof createMember>,
  point: Participant,
  day: number,
) {
  member.windows++;

  if (member.lastDay !== day) {
    member.streak = day === member.lastDay + 1 ? member.streak + 1 : 1;
    member.lastDay = day;
    member.longestStreak = Math.max(member.streak, member.longestStreak);
  }

  if (point.credited !== null && point.credited >= 0) {
    member.creditedSamples++;
    member.creditedSeconds += point.credited;
  }

  const maps = Option.getOrUndefined(decodeSpots(point.maps));

  if (!maps || !maps.length) return;

  if (point.presence < 0 || point.afk < 0 || point.afk > 100) return;
  member.activeSamples++;
  member.activeSeconds += Math.round(
    (point.presence * (100 - point.afk)) / 100,
  );
}

function nightDuty(start: number, end: number) {
  if (end <= start) return false;

  if (end - start >= 17 * 3600000) return true;

  const first = warsawParts(start).hour,
    last = warsawParts(end - 1).hour;

  return first < 6 || first >= 22 || last < 6 || last >= 22 || last < first;
}

function recordParticipation(
  rows: Participant[],
  kill: Settlement,
  memberFor: (point: Participant) => ReturnType<typeof createMember>,
  evidence: typeof evidenceSchema.Type | undefined,
) {
  const night = new Set<number>();
  const recorded = new Set<number>();
  const origin = kill.min.getTime();

  for (const [member, from, to] of evidence?.intervals ?? []) {
    if (to <= from) continue;
    recorded.add(member);

    if (nightDuty(origin + from, origin + to)) night.add(member);
  }

  const { year, month, day } = warsawParts(kill.at.getTime());
  const ordinal = Date.UTC(year, month - 1, day) / 86400000;

  for (const point of rows) {
    const member = memberFor(point);
    trackPresence(member, point, ordinal);
    const peak = evidence?.peaks?.[point.memberId];

    if (peak) {
      member.peakSamples++;
      member.mostMaps = Math.max(member.mostMaps, peak[0]);
      member.mostCharacters = Math.max(member.mostCharacters, peak[1]);
    }

    member.intervalSamples += Number(recorded.has(point.memberId));
    member.nightShifts += Number(night.has(point.memberId));
    const facts = evidence?.confirmations?.[point.memberId];

    if (kill.outcome !== "KILL" || !facts) continue;

    if (facts.winningFight === true || facts.winningFight === false) {
      member.fightSamples++;
      member.fights += Number(facts.winningFight);
    }

    if (facts.confirmedFinder === true || facts.confirmedFinder === false) {
      member.findSamples++;
      member.finds += Number(facts.confirmedFinder);
    }
  }
}

function createMap(
  mapId: string,
  name: string,
  heroId: string,
  target: string,
  worstKillId: string | null = null,
) {
  return {
    mapId,
    name,
    heroId,
    target,
    windows: 0,
    availableSeconds: 0,
    activeSeconds: 0,
    unassignedSeconds: 0,
    uncoveredSeconds: 0,
    gaps: 0,
    worstKillId,
    worstGap: 0,
  };
}

function mapActivity() {
  const maps = new Map<string, ReturnType<typeof createMap>>();
  const hours = hourlyCoverage();
  let summaries = 0;
  let hourlySamples = 0;

  return {
    add(kill: Settlement, target: string) {
      if (!kill.start || !kill.end || kill.end <= kill.start) return;
      const stats = Option.getOrUndefined(decodeMaps(kill.maps));
      const gaps = Option.getOrUndefined(decodeGaps(kill.gaps));

      if (!stats?.length || !gaps) return;

      const duration = Math.round(
        (kill.end.getTime() - kill.start.getTime()) / 1000,
      );

      if (
        stats.some(
          (stat) => stat.coverageSeconds < 0 || stat.coverageSeconds > duration,
        )
      )
        return;
      const byMap = Map.groupBy(gaps, (gap) => gap.mapId);
      summaries++;

      if (hours.add(kill.start, kill.end, stats)) hourlySamples++;

      for (const stat of stats) {
        const row =
          maps.get(stat.mapId) ??
          createMap(stat.mapId, stat.mapName, kill.heroId, target);

        maps.set(stat.mapId, row);
        row.windows++;
        row.availableSeconds += Math.round(mapDurationSeconds(stat, duration));
        row.activeSeconds += Math.round(stat.coverageSeconds);

        for (const gap of byMap.get(stat.mapId) ?? []) {
          const seconds = Math.round(gap.durationSeconds);

          if (seconds <= 0) continue;
          row.gaps++;

          if (gap.gapType === "UNASSIGNED") row.unassignedSeconds += seconds;
          else row.uncoveredSeconds += seconds;

          if (seconds > row.worstGap) {
            row.worstGap = seconds;
            row.worstKillId = kill.id;
          }
        }
      }
    },
    finish: () => ({
      hours: hours.rows(),
      maps: [...maps.values()].map(({ worstGap: _worstGap, ...row }) => row),
      summaries,
      hourlySamples,
    }),
  };
}

export function aggregateActivity(
  heroes: { id: string; npcName: string }[],
  outstanding: Rows<"outstanding">,
  assignments: Rows<"reliefs">,
) {
  const targets = new Map(
    heroes.map((hero) => [
      hero.id,
      {
        heroId: hero.id,
        name: hero.npcName,
        kills: 0,
        effort: 0,
        cancelled: 0,
        unresolved: 0,
        peakMaps: 0,
        peakSamples: 0,
      },
    ]),
  );

  const members = new Map<number, ReturnType<typeof createMember>>();
  const coverage = mapActivity();
  let settlements = 0;
  let unknownReliefs = 0;

  const memberFor = ({
    memberId,
    name,
  }: Pick<Participant, "memberId" | "name">) => {
    const row = members.get(memberId) ?? createMember(memberId, name);
    members.set(memberId, row);

    return row;
  };

  for (const assignment of assignments) {
    if (assignment.accepted === null) unknownReliefs += assignment.total;

    if (assignment.accepted) memberFor(assignment).reliefs += assignment.total;
  }

  for (const row of outstanding) {
    const target = targets.get(row.heroId);

    if (!target) continue;

    if (row.outcome === "CANCELLED") target.cancelled += row.total;

    if (row.outcome === "REVIEW") target.unresolved += row.total;
  }

  return {
    add(kills: Rows<"settled">, points: Rows<"participants">) {
      const byKill = Map.groupBy(points, (row) => row.killId);

      for (const kill of kills) {
        const target = targets.get(kill.heroId);

        if (!target) continue;

        if (kill.outcome === "KILL") target.kills++;
        else target.effort++;
        settlements++;
        const evidence = Option.getOrUndefined(decodeEvidence(kill.evidence));

        if (evidence?.maxSimultaneousMaps !== undefined) {
          target.peakSamples++;
          target.peakMaps = Math.max(
            target.peakMaps,
            evidence.maxSimultaneousMaps,
          );
        }

        recordParticipation(
          byKill.get(kill.id) ?? [],
          kill,
          memberFor,
          evidence,
        );
        coverage.add(kill, target.name);
      }
    },
    finish: () => ({
      settlements,
      unknownReliefs,
      targets: [...targets.values()],
      members: [...members.values()].map(
        ({ lastDay: _lastDay, streak: _streak, ...row }) => row,
      ),
      ...coverage.finish(),
    }),
  };
}
