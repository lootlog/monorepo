import { parseMsToTime } from "@lootlog/datetime";
import {
  getClockSecond,
  subscribeToSecondClock,
} from "@/hooks/utils/second-clock";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Clock } from "lucide-react";
import { cn } from "cn";
import type { CoverageGap } from "../../hooks/queries/use-map-coverage-timer";
import { COVERAGE_SEGMENT_TEXT_CLASS_NAMES } from "../../utils/get-map-coverage-color-class-name";
import {
  isWindowActive,
  type WindowStatus,
} from "../../hooks/use-window-status";
import { useLocalCoverageTimer } from "../../hooks/utils/use-local-coverage-timer";
import type { MapStatus } from "./map-status";

interface MapCoverageTimerProps {
  mapId: string;
  status: MapStatus;
  activeGap?: CoverageGap | null;
  windowStatus: WindowStatus;
}

export const MapCoverageTimer = ({
  mapId,
  status,
  activeGap,
  windowStatus,
}: MapCoverageTimerProps) => {
  const { t } = useTranslation();
  const timerContainerRef = useRef<HTMLSpanElement>(null);
  const timerValueRef = useRef<HTMLSpanElement>(null);

  const { gapType, formattedDuration, startTime } = useLocalCoverageTimer(
    status,
    activeGap,
  );

  const isUnassigned = gapType === "UNASSIGNED";

  const gapTextClassName = isUnassigned
    ? COVERAGE_SEGMENT_TEXT_CLASS_NAMES.UNASSIGNED
    : COVERAGE_SEGMENT_TEXT_CLASS_NAMES.UNCOVERED;

  const tooltipContent = isUnassigned
    ? t("events.maps.gap.unassignedTooltip")
    : t("events.maps.gap.uncoveredTooltip");

  const isTimerVisible =
    isWindowActive(windowStatus) &&
    gapType !== null &&
    formattedDuration !== null;

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- second clock subscription that writes the elapsed time straight into the DOM
  useEffect(() => {
    if (!isTimerVisible || startTime === null) return;

    const updateTimerValue = (currentSecond: number) => {
      const elapsedSeconds = Math.max(
        0,
        currentSecond - Math.floor(startTime / 1000),
      );

      const nextDuration = parseMsToTime(elapsedSeconds * 1000);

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
  }, [isTimerVisible, startTime, tooltipContent]);

  if (!isTimerVisible) {
    return null;
  }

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
        className={cn("font-mono text-xs", gapTextClassName)}
      >
        {formattedDuration}
      </span>
    </span>
  );
};
