import {
  useLayoutEffect,
  useState,
  type CSSProperties,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import {
  getBattleHpTimelineTooltipPayload,
  type BattleHpTimelineTooltipSeries,
} from "./battle-hp-timeline-tooltip";
import { BattleHpTimelineTooltipPanel } from "./battle-hp-timeline-tooltip-panel";

type BattleHpTimelineTooltipPayloadItem = {
  payload?: unknown;
};

type BattleHpTimelineTooltipCoordinate = {
  x?: number;
  y?: number;
};

type BattleHpTimelineTooltipContentProps = {
  active?: boolean;
  chartRootRef: RefObject<HTMLDivElement | null>;
  coordinate?: BattleHpTimelineTooltipCoordinate;
  payload?: BattleHpTimelineTooltipPayloadItem[];
  series: BattleHpTimelineTooltipSeries[];
  getTeamLabel: (team: number) => string;
};

const getTooltipPortalStyle = (
  chartRoot: HTMLDivElement | null,
  coordinate: BattleHpTimelineTooltipCoordinate | undefined,
): CSSProperties | null => {
  if (!chartRoot || !coordinate || typeof document === "undefined") {
    return null;
  }

  const coordinateX = Number(coordinate.x);
  const coordinateY = Number(coordinate.y);

  if (Number.isNaN(coordinateX) || Number.isNaN(coordinateY)) return null;

  const chartBounds = chartRoot.getBoundingClientRect();
  const opensLeft = coordinateX > chartBounds.width / 2;
  const opensAbove = coordinateY > chartBounds.height / 2;

  return {
    left: chartBounds.left + coordinateX + (opensLeft ? -12 : 12),
    position: "fixed",
    top: chartBounds.top + coordinateY + (opensAbove ? -12 : 12),
    transform: [
      opensLeft ? "translateX(-100%)" : "",
      opensAbove ? "translateY(-100%)" : "",
    ]
      .filter(Boolean)
      .join(" "),
    zIndex: 80,
  };
};

export function BattleHpTimelineTooltipContent({
  active,
  chartRootRef,
  coordinate,
  payload,
  series,
  getTeamLabel,
}: BattleHpTimelineTooltipContentProps) {
  const tooltipData = getBattleHpTimelineTooltipPayload(payload?.[0]?.payload);
  const [chartRoot, setChartRoot] = useState<HTMLDivElement | null>(null);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- reads the chart root node after commit so the tooltip can portal into it
  useLayoutEffect(() => {
    setChartRoot(chartRootRef.current);
  }, [active, chartRootRef]);

  if (!active || !tooltipData) {
    return null;
  }

  const tooltipPanel = (
    <BattleHpTimelineTooltipPanel
      tooltipData={tooltipData}
      series={series}
      getTeamLabel={getTeamLabel}
    />
  );

  const portalStyle = getTooltipPortalStyle(chartRoot, coordinate);

  if (!portalStyle) return tooltipPanel;

  return createPortal(
    <div style={portalStyle}>{tooltipPanel}</div>,
    document.body,
  );
}
