import {
  ScrollAreaContent,
  ScrollAreaRoot,
  ScrollAreaViewport,
} from "@/components/ui/primitives/scroll-area-primitive";
import type { ReactNode } from "react";
import { ChatTranscriptPopups } from "./chat-transcript-popups";
import { ScrollToLatestButton } from "@/components/common/scroll-to-latest-button";
import { ScrollBar } from "@/components/ui/scroll-bar";
import { getChatDensityStyle } from "../chat-density";
import type { useTranscriptFollow } from "../hooks/use-transcript-follow";

type ChatTranscriptViewportProps = Omit<
  ReturnType<typeof useTranscriptFollow>,
  "scrollToRow"
> & {
  ariaLabel: string;
  latestLabel: string;
  fontScalePercent: number;
  empty: ReactNode | null;
  children: ReactNode;
};

export const ChatTranscriptViewport = ({
  viewport,
  content,
  atEnd,
  onScroll,
  onWheel,
  onPointerDown,
  scrollToEnd,
  ariaLabel,
  latestLabel,
  fontScalePercent,
  empty,
  children,
}: ChatTranscriptViewportProps) => {
  return (
    <ScrollAreaRoot className="ll:relative ll:flex ll:size-full ll:min-h-0 ll:flex-col ll:overflow-hidden">
      {empty}
      <ScrollAreaViewport
        ref={viewport}
        role="region"
        tabIndex={0}
        aria-label={ariaLabel}
        hidden={empty !== null}
        data-chat-viewport
        data-scroll-fade-viewport
        data-ll-draggable="false"
        className="ll-selectable-text ll:scroll-fade-y ll:scroll-fade-4 ll:size-full ll:min-h-0 ll:overflow-y-auto ll:overscroll-contain ll:rounded ll:outline-none ll:focus-visible:ring-1 ll:focus-visible:ring-inset ll:focus-visible:ring-ring"
        style={{ overflowAnchor: "auto", overflowX: "hidden" }}
        onPointerDown={onPointerDown}
        onScroll={onScroll}
        onWheel={onWheel}
      >
        <ChatTranscriptPopups>
          <ScrollAreaContent
            ref={content}
            aria-relevant="additions"
            role="list"
            aria-live="off"
            className="ll-chat-message-list ll:flex ll:h-max ll:min-h-full ll:w-full ll:min-w-0 ll:flex-col"
            style={{ ...getChatDensityStyle(fontScalePercent), minWidth: 0 }}
          >
            {children}
          </ScrollAreaContent>
        </ChatTranscriptPopups>
      </ScrollAreaViewport>
      <ScrollBar />
      <ScrollToLatestButton
        label={latestLabel}
        hidden={atEnd}
        onClick={scrollToEnd}
      />
    </ScrollAreaRoot>
  );
};
