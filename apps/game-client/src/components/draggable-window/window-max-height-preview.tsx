import { MAX_HEIGHT_PREVIEW_LINE_HEIGHT } from "./use-draggable-window-frame";

type WindowMaxHeightPreviewProps = {
  shadeOffset: number;
  boundaryOffset: number;
};

export const WindowMaxHeightPreview = ({
  shadeOffset,
  boundaryOffset,
}: WindowMaxHeightPreviewProps) => (
  <div
    data-ll-max-height-preview=""
    className="ll:pointer-events-none ll:absolute ll:inset-0 ll:z-10"
  >
    <div className="ll:absolute ll:inset-0 ll:bg-blue-500/8" />
    <div
      className="ll:absolute ll:left-0 ll:right-0 ll:bg-blue-400/20"
      style={{
        top: shadeOffset,
        bottom: 0,
      }}
    />
    <div
      className="ll:absolute ll:left-0 ll:right-0 ll:bg-blue-300/90 ll:shadow-[0_0_0_1px_rgba(147,197,253,0.45)]"
      style={{
        top: boundaryOffset,
        height: MAX_HEIGHT_PREVIEW_LINE_HEIGHT,
      }}
    />
  </div>
);
