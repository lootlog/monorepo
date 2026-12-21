import { parseMsToTime } from "@lootlog/datetime";
import {
  getClockSecond,
  subscribeToSecondClock,
} from "@/hooks/utils/second-clock";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Clock } from "lucide-react";
import { cn } from "cn";
import type { CoverageGapResponseDto as CoverageGap } from "@lootlog/client/main";
import { COVERAGE_SEGMENT_TEXT_CLASS_NAMES } from "../../utils/get-map-coverage-color-class-name";
import {
  isWindowActive,
  type WindowStatus,
} from "../../hooks/use-window-status";
import type { MapStatus } from "./map-status";

interface MapCoverageTimerProps {
  mapId: string;
  status: MapStatus;
  activeGap?: CoverageGap | null;
  windowStatus: WindowStatus;
}

const getGapStart = (status: MapStatus, gap?: CoverageGap | null) => {
  if (!gap || gap.endedAt || status === "ASSIGNED_PRESENT") return null;
  const expectedType = status === "UNASSIGNED" ? "UNASSIGNED" : "UNCOVERED";

  if (gap.gapType !== expectedType) return null;

  const start = Date.parse(gap.startedAt);

  return Number.isFinite(start) ? Math.floor(start / 1000) : null;
};

const formatElapsed = (
  startSecond: number,
  currentSecond: number,
  estimated: boolean,
) => {
  const elapsed = parseMsToTime(
    Math.max(0, currentSecond - startSecond) * 1000,
  );

  return estimated ? `≈${elapsed}` : elapsed;
};

export const MapCoverageTimer = ({
  mapId,
  status,
  activeGap,
  windowStatus,
}: MapCoverageTimerProps) => {
  const { t } = useTranslation();
  const timerContainerRef = useRef<HTMLSpanElement>(null);
  const timerValueRef = useRef<HTMLSpanElement>(null);

  const present = status === "ASSIGNED_PRESENT";

  const [coverage, setCoverage] = useState({
    present,
    coveredGapId: present ? activeGap?.id : undefined,
  });

  if (status !== "ASSIGNED_UNKNOWN" && present !== coverage.present) {
    setCoverage({
      present,
      coveredGapId: present ? activeGap?.id : coverage.coveredGapId,
    });
  }

  const active = isWindowActive(windowStatus);

  const uncovered =
    active && (status === "ASSIGNED_ABSENT" || status === "ASSIGNED_AFK");

  const [observedSince, setObservedSince] = useState(() =>
    uncovered ? getClockSecond() : null,
  );

  if (uncovered !== (observedSince !== null)) {
    setObservedSince(uncovered ? getClockSecond() : null);
  }

  const confirmedSince =
    active && activeGap?.id !== coverage.coveredGapId
      ? getGapStart(status, activeGap)
      : null;

  const startSecond = confirmedSince ?? observedSince;
  const estimated = confirmedSince === null && observedSince !== null;
  const isUnassigned = status === "UNASSIGNED";

  const gapTextClassName = isUnassigned
    ? COVERAGE_SEGMENT_TEXT_CLASS_NAMES.UNASSIGNED
    : COVERAGE_SEGMENT_TEXT_CLASS_NAMES.UNCOVERED;

  const tooltipContent = estimated
    ? t("events.maps.gap.estimatedTooltip")
    : isUnassigned
      ? t("events.maps.gap.unassignedTooltip")
      : t("events.maps.gap.uncoveredTooltip");

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- second clock subscription that writes the elapsed time straight into the DOM
  useEffect(() => {
    if (startSecond === null) return;

    const updateTimerValue = (currentSecond: number) => {
      const nextDuration = formatElapsed(startSecond, currentSecond, estimated);

      if (timerValueRef.current) {
        timerValueRef.current.textContent = nextDuration;
      }

      timerContainerRef.current?.setAttribute(
        "aria-label",
        `${tooltipContent}: ${nextDuration}`,
      );
    };

    updateTimerValue(getClockSecond());

    return subscribeToSecondClock(updateTimerValue);
  }, [startSecond, tooltipContent, estimated]);

  if (startSecond === null) return null;

  const formattedDuration = formatElapsed(
    startSecond,
    getClockSecond(),
    estimated,
  );

  return (
    <span
      ref={timerContainerRef}
      className="flex shrink-0 cursor-help items-center gap-1"
      data-map-coverage-timer={mapId}
      title={tooltipContent}
      aria-label={`${tooltipContent}: ${formattedDuration}`}
    >
      <Clock className={cn("size-3", gapTextClassName)} />
      <span
        ref={timerValueRef}
        className={cn("tabular-nums text-xs", gapTextClassName)}
      >
        {formattedDuration}
      </span>
    </span>
  );
};
