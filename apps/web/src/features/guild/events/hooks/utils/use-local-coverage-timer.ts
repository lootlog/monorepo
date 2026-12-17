import { parseMsToTime } from "@lootlog/datetime";
import { getClockSecond } from "@/hooks/utils/second-clock";
import { useState } from "react";
import type { CoverageGap } from "../queries/use-map-coverage-timer";

export type CoverageGapType = "UNASSIGNED" | "UNCOVERED";

export type MapStatus =
  | "ASSIGNED_PRESENT"
  | "ASSIGNED_ABSENT"
  | "ASSIGNED_AFK"
  | "ASSIGNED_UNKNOWN"
  | "UNASSIGNED";

const getGapTypeFromStatus = (status: MapStatus): CoverageGapType | null => {
  if (status === "ASSIGNED_PRESENT") return null;

  if (status === "ASSIGNED_UNKNOWN") return null;

  if (status === "UNASSIGNED") return "UNASSIGNED";

  return "UNCOVERED";
};

type TrackedGap = {
  gapType: CoverageGapType | null;
  activeGapId: string | null;
  backendStartTime: number | null;
  startTime: number | null;
};

const parseBackendStartTime = (startedAt: string | null | undefined) => {
  if (!startedAt) return null;

  const startTime = Date.parse(startedAt);

  return Number.isNaN(startTime) ? null : startTime;
};

const isSameTrackedGap = (tracked: TrackedGap, next: TrackedGap) =>
  tracked.gapType === next.gapType &&
  tracked.activeGapId === next.activeGapId &&
  tracked.backendStartTime === next.backendStartTime;

const resolveStartTime = (
  tracked: TrackedGap,
  { gapType, backendStartTime }: TrackedGap,
) => {
  if (gapType === null) return null;

  if (backendStartTime !== null) return backendStartTime;

  return tracked.gapType === gapType
    ? tracked.startTime
    : getClockSecond() * 1000;
};

export const useLocalCoverageTimer = (
  status: MapStatus,
  activeGap?: Pick<CoverageGap, "gapType" | "id" | "startedAt"> | null,
) => {
  const [ignoredGapId, setIgnoredGapId] = useState<string | null>(null);

  const [tracked, setTracked] = useState<TrackedGap>({
    gapType: null,
    activeGapId: null,
    backendStartTime: null,
    startTime: null,
  });

  const statusGapType = getGapTypeFromStatus(status);
  const activeGapId = activeGap?.id ?? null;
  const activeGapType = activeGap?.gapType ?? null;
  const isActiveGapIgnored = activeGapId === ignoredGapId;
  const fallbackGapType = isActiveGapIgnored ? null : activeGapType;

  const gapType =
    statusGapType ?? (status === "ASSIGNED_UNKNOWN" ? fallbackGapType : null);

  const tracksBackendGap =
    gapType !== null &&
    activeGapId !== null &&
    !isActiveGapIgnored &&
    activeGapType === gapType;

  const next: TrackedGap = {
    gapType,
    activeGapId,
    backendStartTime: tracksBackendGap
      ? parseBackendStartTime(activeGap?.startedAt)
      : null,
    startTime: null,
  };

  if (!isSameTrackedGap(tracked, next)) {
    if (gapType === null && activeGapId !== null) setIgnoredGapId(activeGapId);

    setTracked({ ...next, startTime: resolveStartTime(tracked, next) });
  }

  const { startTime } = tracked;

  const elapsedSeconds =
    startTime === null
      ? 0
      : Math.max(0, getClockSecond() - Math.floor(startTime / 1000));

  return {
    gapType,
    elapsedSeconds,
    formattedDuration: gapType ? parseMsToTime(elapsedSeconds * 1000) : null,
    startTime,
  };
};
