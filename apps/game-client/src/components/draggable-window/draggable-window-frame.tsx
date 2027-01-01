import {
  DESKTOP_WINDOW_ANIMATION,
  endsWindowAnimation,
} from "./window-animation-end";
import { cn } from "cn";
import type { CSSProperties } from "react";
import { WindowDragShadow } from "./window-drag-shadow";
import { WindowMaxHeightPreview } from "./window-max-height-preview";
import type { WindowAnimationPhase } from "@/hooks/ui/use-window-presence";
import type { WindowOpacity } from "@/store/windows.store";
import { WindowTitleBar } from "./window-title-bar";
import { WindowResizeHandle } from "./window-resize-handle";
import {
  resolveDraggableWindowFrameProps,
  useDraggableWindowFrame,
  type DraggableWindowFrameProps,
} from "./use-draggable-window-frame";

const getWindowCursor = ({
  isLocked,
  isDragging,
}: {
  isLocked: boolean;
  isDragging: boolean;
}) => {
  if (isLocked) {
    return "default";
  }

  if (isDragging) {
    return "grabbing";
  }

  return "grab";
};

const getWindowInteractionStyle = ({
  isLocked,
  isDragging,
  dragsFromBody,
  animationPhase,
}: {
  isLocked: boolean;
  isDragging: boolean;
  dragsFromBody: boolean;
  animationPhase: WindowAnimationPhase;
}): CSSProperties => ({
  cursor: getWindowCursor({ isLocked, isDragging }),
  touchAction: dragsFromBody ? "none" : undefined,
  pointerEvents: animationPhase === "exit" ? "none" : undefined,
});

const RESIZE_HIDDEN_PHASES: ReadonlySet<WindowAnimationPhase> = new Set([
  "preparing",
  "exit",
]);

const getWindowSurfaceClassName = ({
  collapsed,
  disableTitle,
  animationPhase,
  opacity,
  isMaxHeightAdjustmentArmed,
}: {
  disableTitle: boolean | undefined;
  collapsed: boolean | undefined;
  animationPhase: WindowAnimationPhase;
  opacity: WindowOpacity;
  isMaxHeightAdjustmentArmed: boolean | undefined;
}) =>
  cn(
    "ll:w-full ll:h-full ll:overflow-hidden ll:rounded-lg ll:shadow-[2px_2px_3px_3px_rgba(12,13,13,0.4)] ll:border ll:border-white/50 ll:relative ll:text-foreground ll:flex ll:flex-col",
    collapsed ? "ll:p-0.5" : "ll:p-1",
    {
      "ll:pt-0": !collapsed && !disableTitle,
      "ll-window-preparing": animationPhase === "preparing",
      "ll-window-enter": animationPhase === "enter",
      "ll-window-exit": animationPhase === "exit",
      "ll:[text-shadow:0_0_2px_rgb(0_0_0),0_1px_2px_rgb(0_0_0)]": opacity <= 3,
      "ll:bg-black/15": opacity === 1,
      "ll:bg-black/25": opacity === 2,
      "ll:bg-black/50": opacity === 3,
      "ll:bg-black/75": opacity === 4,
      "ll:bg-black": opacity === 5,
      "ll:border-blue-400/80 ll:ring-1 ll:ring-blue-400/60":
        isMaxHeightAdjustmentArmed,
    },
  );

export function DraggableWindowFrame(props: DraggableWindowFrameProps) {
  const frameProps = resolveDraggableWindowFrameProps(props);

  const {
    children,
    id,
    actions,
    titleAction,
    title,
    onClose,
    minWidth,
    minHeight,
    maxWidth,
    maxHeight,
    isMaxHeightAdjustmentArmed,
    closable,
    disableTitle,
    draggableContent,
    collapsed,
    contentClassName,
    animationPhase,
    onWindowAnimationEnd,
  } = frameProps;

  const {
    opacity,
    isLocked,
    contentRef,
    windowBodyRef,
    titleBarRef,
    allowsHorizontalResize,
    allowsVerticalResize,
    isAdjustingMaxHeight,
    contentMaxHeight,
    previewBoundaryOffset,
    previewShadeOffset,
    style,
    draggableRef,
    position,
    isDragging,
    handleResize,
    handleResizeStart,
    handleResizeEnd,
    handleOpacityChange,
    handleClick,
    onPointerDown,
    onPointerDownCapture,
    handleLockToggle,
    handleKeyDown,
    titleId,
    zIndex,
  } = useDraggableWindowFrame(frameProps);

  return (
    <div
      role="dialog"
      aria-labelledby={disableTitle ? undefined : titleId}
      aria-label={disableTitle ? title : undefined}
      aria-hidden={animationPhase === "exit" ? true : undefined}
      tabIndex={-1}
      className="ll:pointer-events-auto ll:absolute ll:outline-none"
      ref={draggableRef}
      data-ll-draggable-window={id}
      style={{
        ...style,
        maxWidth,
        maxHeight,
        top: position.y,
        left: position.x,
        zIndex,
        contain: "layout style",
        ...getWindowInteractionStyle({
          isLocked,
          isDragging,
          dragsFromBody: Boolean(disableTitle || draggableContent),
          animationPhase,
        }),
      }}
      onPointerDownCapture={onPointerDownCapture}
      onPointerDown={disableTitle ? onPointerDown : undefined}
      onWheel={(e) => e.stopPropagation()}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      id={`ll-${id}`}
    >
      <div
        className={getWindowSurfaceClassName({
          collapsed,
          disableTitle,
          animationPhase,
          opacity,
          isMaxHeightAdjustmentArmed,
        })}
        ref={windowBodyRef}
        onAnimationEnd={(event) => {
          if (
            endsWindowAnimation(event, DESKTOP_WINDOW_ANIMATION, animationPhase)
          )
            onWindowAnimationEnd();
        }}
      >
        {!disableTitle && (
          <div ref={titleBarRef} className={collapsed ? "ll:h-6" : "ll:h-7"}>
            <WindowTitleBar
              title={title}
              titleId={titleId}
              actions={actions}
              titleAction={titleAction}
              closable={closable}
              opacity={opacity}
              isLocked={isLocked}
              onOpacityChange={handleOpacityChange}
              onLockToggle={handleLockToggle}
              onClose={onClose}
              onPointerDown={onPointerDown}
            />
          </div>
        )}
        <div
          ref={contentRef}
          className={cn(
            "ll:flex-1 ll:overflow-hidden ll:cursor-auto ll:relative",
            contentClassName,
          )}
          style={{ maxHeight: contentMaxHeight }}
          onPointerDown={
            draggableContent
              ? onPointerDown
              : (event) => event.stopPropagation()
          }
        >
          {isAdjustingMaxHeight && (
            <WindowMaxHeightPreview
              shadeOffset={previewShadeOffset}
              boundaryOffset={previewBoundaryOffset}
            />
          )}
          {children}
        </div>
      </div>
      <WindowDragShadow
        isDragging={isDragging}
        animationPhase={animationPhase}
      />
      {(allowsHorizontalResize || allowsVerticalResize) && !isLocked && (
        <WindowResizeHandle
          minWidth={minWidth}
          minHeight={minHeight}
          maxWidth={maxWidth}
          maxHeight={maxHeight}
          allowHorizontalResize={allowsHorizontalResize}
          allowVerticalResize={allowsVerticalResize}
          onResize={handleResize}
          onResizeStart={handleResizeStart}
          onResizeEnd={handleResizeEnd}
          hidden={RESIZE_HIDDEN_PHASES.has(animationPhase)}
        />
      )}
    </div>
  );
}
