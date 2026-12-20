import { endsWindowAnimation } from "./window-animation-end";
import { WindowTitle } from "./window-title";
import { cn } from "cn";
import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { useMobileMode } from "@/hooks/ui/use-mobile-mode";
import type { WindowAnimationPhase } from "@/hooks/ui/use-window-presence";
import type { MobilePanelWindowId } from "@/lib/mobile-ui/mobile-windows";
import { useMobileUiStore } from "@/store/mobile-ui.store";
import { useWindowsStore } from "@/store/windows.store";
import { MobilePanelControls } from "./mobile-panel-controls";
import { useMobilePanelNav } from "./mobile-panel-nav-context";
import {
  useWindowAnimationCancel,
  useWindowFocusLifecycle,
} from "./use-mobile-frame-lifecycle";

type MobilePanelFrameProps = {
  id: MobilePanelWindowId;
  title: string;
  titleAction?: React.ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  closable?: boolean;
  onClose?: () => void;
  animationPhase: WindowAnimationPhase;
  onWindowAnimationEnd: () => void;
};

export const MobilePanelFrame = ({
  id,
  title,
  actions,
  titleAction,
  children,
  closable = true,
  onClose,
  animationPhase,
  onWindowAnimationEnd,
}: MobilePanelFrameProps) => {
  const { orientation } = useMobileMode();
  const isPortrait = orientation === "portrait";

  const opacity = useWindowsStore((state) => state[id].opacity);

  const sheetExpanded = useMobileUiStore((state) => state.sheetExpanded);
  const closePanel = useMobileUiStore((state) => state.closePanel);
  const panelNav = useMobilePanelNav(id);

  const dialogRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleId = `ll-${id}-title`;
  const animationPrefix = isPortrait ? "ll-mobile-sheet" : "ll-mobile-drawer";

  useWindowFocusLifecycle(id, animationPhase, dialogRef);
  useWindowAnimationCancel(
    bodyRef,
    animationPhase,
    animationPrefix,
    onWindowAnimationEnd,
  );

  const handleClose = () => {
    if (onClose) {
      onClose();
    } else {
      closePanel();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape" || event.nativeEvent.isComposing) return;

    event.stopPropagation();

    if (event.defaultPrevented || !closable) return;

    if (animationPhase === "exit") return;
    event.preventDefault();
    handleClose();
  };

  return (
    <>
      {isPortrait ? (
        <div
          aria-hidden="true"
          data-ll-mobile-backdrop=""
          className={cn(
            "ll:pointer-events-auto ll:fixed ll:inset-0 ll:z-[400] ll:bg-black/35",
            animationPhase === "exit" && "ll:pointer-events-none ll:opacity-0",
          )}
          onClick={(event) => {
            event.stopPropagation();

            if (closable) handleClose();
          }}
        />
      ) : null}
      <div
        ref={dialogRef}
        role="dialog"
        aria-labelledby={titleId}
        aria-hidden={animationPhase === "exit" ? true : undefined}
        tabIndex={-1}
        id={`ll-${id}`}
        data-ll-mobile-panel={id}
        data-ll-mobile-orientation={orientation}
        className={cn(
          "ll:pointer-events-auto ll:fixed ll:z-[410] ll:outline-none",
          isPortrait
            ? cn(
                "ll:inset-x-0 ll:bottom-0",
                sheetExpanded ? "ll:h-[92dvh]" : "ll:h-[68dvh]",
              )
            : "ll:top-0 ll:right-0 ll:bottom-0 ll:w-[min(380px,56dvw)]",
        )}
        style={{
          contain: "layout style",
          pointerEvents: animationPhase === "exit" ? "none" : undefined,
        }}
        onClick={(event) => event.stopPropagation()}
        onWheel={(event) => event.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div
          ref={bodyRef}
          className={cn(
            "ll:relative ll:flex ll:size-full ll:flex-col ll:overflow-hidden ll:border ll:border-white/50 ll:text-foreground ll:shadow-[2px_2px_3px_3px_rgba(12,13,13,0.4)]",
            isPortrait
              ? "ll:rounded-t-lg ll:border-b-0"
              : "ll:rounded-l-lg ll:border-y-0 ll:border-r-0",
            {
              [`${animationPrefix}-preparing`]: animationPhase === "preparing",
              [`${animationPrefix}-enter`]: animationPhase === "enter",
              [`${animationPrefix}-exit`]: animationPhase === "exit",
              "ll:[text-shadow:0_0_2px_rgb(0_0_0),0_1px_2px_rgb(0_0_0)]":
                opacity <= 3,
              "ll:bg-black/25": opacity === 1,
              "ll:bg-black/45": opacity === 2,
              "ll:bg-black/70": opacity === 3,
              "ll:bg-black/92": opacity === 4,
              "ll:bg-black": opacity === 5,
            },
          )}
          style={
            isPortrait
              ? undefined
              : { paddingRight: "env(safe-area-inset-right, 0px)" }
          }
          onAnimationEnd={(event) => {
            if (endsWindowAnimation(event, animationPrefix, animationPhase))
              onWindowAnimationEnd();
          }}
        >
          <div className="ll:grid ll:min-h-9 ll:shrink-0 ll:grid-cols-[1fr_auto_1fr] ll:items-center ll:gap-1 ll:px-1.5 ll:py-1">
            <div className="ll:flex ll:items-center ll:gap-0.5 ll:justify-self-start">
              {actions}
            </div>
            <WindowTitle id={titleId} title={title} action={titleAction} />
            <MobilePanelControls
              id={id}
              isPortrait={isPortrait}
              closable={closable}
              onClose={handleClose}
            />
          </div>
          <div className="ll:relative ll:min-h-0 ll:flex-1 ll:overflow-hidden">
            {children}
          </div>
          {panelNav}
        </div>
      </div>
    </>
  );
};
