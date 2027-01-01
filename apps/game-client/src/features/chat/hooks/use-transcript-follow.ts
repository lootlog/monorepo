import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type WheelEvent,
} from "react";
import type { ChatRenderableMessage } from "../chat.helpers";

export type ChatScrollPosition = {
  atEnd: boolean;
  messageId?: string;
  offset: number;
};

type TranscriptOptions = {
  rows: readonly ChatRenderableMessage[];
  initialPosition?: ChatScrollPosition;
  isActive: boolean;
  unreadIds?: ReadonlySet<string>;
  onMessagesSeen?: (ids: string[], atEnd: boolean) => void;
  onPositionChange?: (position: ChatScrollPosition) => void;
  revealOlder?: () => void;
};

const firstVisibleIndex = (children: HTMLCollection, top: number) => {
  let low = 0;
  let high = children.length;

  while (low < high) {
    const middle = (low + high) >>> 1;
    const item = children[middle];

    if (item && item.getBoundingClientRect().bottom > top) high = middle;
    else low = middle + 1;
  }

  return low;
};

const viewportScale = (element: HTMLElement, box: DOMRect) =>
  element.offsetHeight > 0 && box.height > 0
    ? box.height / element.offsetHeight
    : 1;

const isAtEnd = (element: HTMLElement) =>
  element.scrollHeight - element.clientHeight - element.scrollTop <= 1;

function readVisibleRows(
  element: HTMLElement,
  children: HTMLCollection,
  rows: readonly ChatRenderableMessage[],
  observe: boolean,
  end: boolean,
) {
  const box = element.getBoundingClientRect();
  const ids: string[] = [];
  let position: ChatScrollPosition | undefined;
  let first: Element | undefined;

  for (let i = firstVisibleIndex(children, box.top); i < rows.length; i++) {
    const row = rows[i];
    const child = children[i];

    if (!row || !child || row.kind === "date-divider") continue;
    const rect = child.getBoundingClientRect();

    if (!position) {
      first = child;
      position = {
        atEnd: end,
        messageId: row.message.id,
        offset: (rect.top - box.top) / viewportScale(element, box),
      };
    }

    if (!observe || rect.top >= box.bottom) break;

    if (rect.height > 0 && box.width > 0) {
      if (row.kind === "npc-group") ids.push(...row.messageIds);
      else ids.push(row.message.id);
    }
  }

  return { position, ids, first };
}

export const useTranscriptFollow = ({
  rows,
  initialPosition,
  isActive,
  unreadIds,
  onMessagesSeen,
  onPositionChange,
  revealOlder,
}: TranscriptOptions) => {
  const viewport = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const following = useRef(initialPosition?.atEnd !== false);
  const restored = useRef(false);
  const pointerHeld = useRef(false);
  const anchor = useRef<{ element: Element; offset: number } | null>(null);
  const [atEnd, setAtEnd] = useState(initialPosition?.atEnd !== false);

  const positionAtEnd = (element: HTMLElement, observe: boolean) => {
    onPositionChange?.({ atEnd: true, offset: 0 });
    const last = rows.at(-1);

    if (
      observe &&
      last &&
      last.kind !== "date-divider" &&
      element.clientWidth > 0
    ) {
      onMessagesSeen?.([last.message.id], true);
    }
  };

  const syncPosition = (element: HTMLElement, prepend = false) => {
    const list = content.current;

    if (!list || !isActive || element.clientHeight === 0) return;

    const end = isAtEnd(element);
    setAtEnd(end);

    const observe =
      !!onMessagesSeen && unreadIds?.size !== 0 && !document.hidden;

    if (end && !prepend) return positionAtEnd(element, observe);

    const { position, ids, first } = readVisibleRows(
      element,
      list.children,
      rows,
      observe,
      end,
    );

    if (prepend && first && position)
      anchor.current = { element: first, offset: position.offset };

    if (position) onPositionChange?.(position);

    if (ids.length > 0) onMessagesSeen?.(ids, end);
  };

  const scrollToRow = (id: string, offset?: number) => {
    const element = viewport.current;

    const row = content.current?.querySelector<HTMLElement>(
      `[data-message-id="${CSS.escape(id)}"]`,
    );

    if (!element || !row) return false;

    const rect = row.getBoundingClientRect();

    const box = element.getBoundingClientRect();
    const scale = viewportScale(element, box);
    const top = (rect.top - box.top) / scale + element.scrollTop;

    anchor.current = null;
    restored.current = true;
    element.scrollTop =
      top - (offset ?? (element.clientHeight - rect.height / scale) / 2);
    following.current = isAtEnd(element);

    return true;
  };

  const scrollToEnd = () => {
    const element = viewport.current;

    if (!element) return;
    following.current = true;
    anchor.current = null;
    element.scrollTop = element.scrollHeight;
  };

  const syncLayout = useEffectEvent(() => {
    const element = viewport.current;

    if (!element || !isActive || !rows.length || !element.clientHeight) return;

    if (!restored.current) {
      restored.current = true;

      if (initialPosition?.atEnd === false && initialPosition.messageId)
        scrollToRow(initialPosition.messageId, initialPosition.offset);
    }

    const saved = anchor.current;
    anchor.current = null;

    if (saved?.element.isConnected) {
      const box = element.getBoundingClientRect();

      const delta =
        (saved.element.getBoundingClientRect().top - box.top) /
          viewportScale(element, box) -
        saved.offset;

      if (Math.abs(delta) > 0.5) element.scrollTop += delta;
    } else if (following.current && !pointerHeld.current && !isAtEnd(element)) {
      scrollToEnd();
    }

    syncPosition(element);

    if (element.scrollHeight <= element.clientHeight) revealOlder?.();
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- follows the transcript after browser layout, including equal-sized replacements and viewport resizes
  useLayoutEffect(() => {
    const element = viewport.current;
    const list = content.current;

    if (!element || !list || !isActive) return;
    const observer = new ResizeObserver(syncLayout);
    observer.observe(element);
    observer.observe(list);
    document.addEventListener("visibilitychange", syncLayout);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncLayout);
    };
  }, [rows, unreadIds, isActive]);

  const resumeAtEnd = (element: HTMLElement) => {
    following.current =
      !pointerHeld.current &&
      isAtEnd(element) &&
      !window.getSelection()?.toString();
  };

  const releasePosition = useEffectEvent(() => {
    if (!pointerHeld.current) return;
    pointerHeld.current = false;

    if (viewport.current) resumeAtEnd(viewport.current);
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- ends a text selection gesture even when the pointer leaves the viewport
  useEffect(() => {
    window.addEventListener("pointerup", releasePosition);
    window.addEventListener("pointercancel", releasePosition);

    return () => {
      window.removeEventListener("pointerup", releasePosition);
      window.removeEventListener("pointercancel", releasePosition);
    };
  }, []);

  return {
    viewport,
    content,
    atEnd,
    scrollToRow,
    scrollToEnd,
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      if (
        event.target instanceof Element &&
        event.target.closest(
          "button, a, input, textarea, [contenteditable=true]",
        )
      )
        return;
      pointerHeld.current = true;
      following.current = false;
    },
    onWheel: (event: WheelEvent<HTMLDivElement>) => {
      if (event.deltaY > 0) resumeAtEnd(event.currentTarget);
      else if (event.deltaY < 0 && event.currentTarget.scrollTop > 0)
        following.current = false;
    },
    onScroll: () => {
      const element = viewport.current;

      if (!element) return;
      restored.current = true;
      resumeAtEnd(element);

      const prepend =
        !!revealOlder && element.scrollTop <= element.clientHeight;

      syncPosition(element, prepend);

      if (prepend) revealOlder?.();
    },
  };
};
