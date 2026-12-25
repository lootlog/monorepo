import { minBy } from "es-toolkit";
import {
  type RefObject,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

const ROW_OVERSCAN = 4;

const FALLBACK_VIEWPORT_HEIGHT_PX = 320;

type RowWindowInput = {
  anchorKeys?: readonly string[];
  rowCount: number;
  rowHeight: number;
  viewportRef: RefObject<HTMLElement | null>;
};

type RowAnchor = {
  keys: readonly string[];
  rowHeight: number;
  topRow: number;
};

const findRowShift = (anchor: RowAnchor, rowKeys: readonly string[]) => {
  const shifts = anchor.keys.flatMap((key, offset) => {
    const index = rowKeys.indexOf(key);

    return index === -1 ? [] : [index - anchor.topRow - offset];
  });

  return minBy(shifts, Math.abs) ?? 0;
};

export const useRowWindow = ({
  anchorKeys,
  rowCount,
  rowHeight,
  viewportRef,
}: RowWindowInput) => {
  const scrollTopRef = useRef(0);
  const anchorRef = useRef<RowAnchor | null>(null);

  const [viewport, setViewport] = useState({
    height: FALLBACK_VIEWPORT_HEIGHT_PX,
    topRow: 0,
  });

  const rowsPerViewport = Math.ceil(viewport.height / rowHeight);

  const topRow = Math.min(
    viewport.topRow,
    Math.max(0, rowCount - rowsPerViewport),
  );

  const visibleEndIndex = Math.min(rowCount, topRow + rowsPerViewport + 1);

  const syncViewport = useEffectEvent(() => {
    const element = viewportRef.current;

    if (!element) return;

    const scrollTop = Math.max(0, element.scrollTop);
    const height = element.clientHeight || FALLBACK_VIEWPORT_HEIGHT_PX;
    const nextTopRow = Math.floor(scrollTop / rowHeight);

    scrollTopRef.current = scrollTop;
    setViewport((current) =>
      current.height === height && current.topRow === nextTopRow
        ? current
        : { height, topRow: nextTopRow },
    );
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- scroll listener and ResizeObserver that track the windowed list viewport
  useLayoutEffect(() => {
    const element = viewportRef.current;

    if (!element) return undefined;

    const handleViewportChange = () => syncViewport();

    handleViewportChange();
    element.addEventListener("scroll", handleViewportChange, {
      passive: true,
    });

    const resizeObserver = new ResizeObserver(handleViewportChange);

    resizeObserver.observe(element);

    return () => {
      element.removeEventListener("scroll", handleViewportChange);
      resizeObserver.disconnect();
    };
  }, [viewportRef]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- moves the DOM scroll position with the rows the player is reading when rows above them come or go
  useLayoutEffect(() => {
    const element = viewportRef.current;

    if (!element || !anchorKeys) return;

    const anchor = scrollTopRef.current > 0 ? anchorRef.current : null;
    const rowShift = anchor ? findRowShift(anchor, anchorKeys) : 0;

    const nextTopRow =
      anchor && rowShift !== 0 ? anchor.topRow + rowShift : topRow;

    const offsetChange = anchor
      ? (anchor.topRow + rowShift) * rowHeight -
        anchor.topRow * anchor.rowHeight
      : 0;

    anchorRef.current = {
      keys: anchorKeys.slice(nextTopRow, nextTopRow + visibleEndIndex - topRow),
      rowHeight,
      topRow: nextTopRow,
    };

    if (offsetChange === 0) return;

    element.scrollTop = scrollTopRef.current + offsetChange;
    syncViewport();
  });

  return {
    endIndex: Math.min(rowCount, visibleEndIndex + ROW_OVERSCAN),
    startIndex: Math.max(0, topRow - ROW_OVERSCAN),
  };
};
