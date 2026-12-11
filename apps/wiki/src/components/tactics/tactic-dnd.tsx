import {
  createContext,
  use,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import type {
  TacticConditionAt,
  TacticConditionKind,
  TacticConditionTarget,
} from "@lootlog/domain/battle-tactics";

export type TacticDragItem =
  | {
      readonly kind: "paletteCondition";
      readonly condition: TacticConditionKind;
    }
  | { readonly kind: "paletteAction"; readonly action: number }
  | { readonly kind: "paletteTemplate"; readonly key: string }
  | { readonly kind: "condition"; readonly at: TacticConditionAt }
  | { readonly kind: "rule"; readonly index: number };

export type TacticDropTarget =
  | { readonly kind: "condition"; readonly target: TacticConditionTarget }
  | { readonly kind: "action"; readonly rule: number }
  | { readonly kind: "gap"; readonly index: number }
  | { readonly kind: "trash" };

export type TacticDragPreview = {
  readonly label: string;
  readonly tone: string;
};

type TacticDrag = {
  readonly item: TacticDragItem;
  readonly preview: TacticDragPreview;
  readonly x: number;
  readonly y: number;
  readonly target: TacticDropTarget | null;
};

type TacticDnd = {
  readonly drag: TacticDrag | null;
  readonly begin: (
    event: ReactPointerEvent,
    item: TacticDragItem,
    preview: TacticDragPreview,
  ) => void;
};

const TacticDndContext = createContext<TacticDnd>({
  drag: null,
  begin: () => {},
});

const DRAG_THRESHOLD = 6;

const LONG_PRESS_MS = 280;

const EDGE = 72;

const EDGE_SPEED = 14;

export const DROP_ATTRIBUTE = "data-tactic-drop";

export const sameDropTarget = (
  left: TacticDropTarget | null,
  right: TacticDropTarget,
) => left !== null && JSON.stringify(left) === JSON.stringify(right);

const swallowNextClick = () => {
  const swallow = (event: MouseEvent) => {
    event.stopPropagation();
    event.preventDefault();
  };

  globalThis.addEventListener("click", swallow, { capture: true, once: true });
  globalThis.setTimeout(
    () => globalThis.removeEventListener("click", swallow, { capture: true }),
    0,
  );
};

const scrollerAt = (x: number, y: number) => {
  for (
    let current = document.elementFromPoint(x, y);
    current;
    current = current.parentElement
  ) {
    const { overflowY } = getComputedStyle(current);

    if (
      (overflowY === "auto" || overflowY === "scroll") &&
      current.scrollHeight > current.clientHeight
    ) {
      return current;
    }
  }

  return document.scrollingElement;
};

const dropTargetAt = (x: number, y: number): TacticDropTarget | null => {
  const encoded = document
    .elementFromPoint(x, y)
    ?.closest(`[${DROP_ATTRIBUTE}]`)
    ?.getAttribute(DROP_ATTRIBUTE);

  // SAFETY: only TacticDropZone and TacticConditionChip write this attribute, from a TacticDropTarget.
  return encoded ? (JSON.parse(encoded) as TacticDropTarget) : null;
};

export function TacticDndProvider({
  snapshot,
  accepts,
  onDrop,
  children,
}: {
  snapshot: string;
  accepts: (item: TacticDragItem, target: TacticDropTarget) => boolean;
  onDrop: (item: TacticDragItem, target: TacticDropTarget) => void;
  children: ReactNode;
}) {
  const [drag, setDrag] = useState<TacticDrag | null>(null);
  const abort = useRef<(() => void) | null>(null);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- abandons a pointer drag that started against an older tactics snapshot
  useEffect(() => abort.current?.(), [snapshot]);

  const begin = (
    event: ReactPointerEvent,
    item: TacticDragItem,
    preview: TacticDragPreview,
  ) => {
    if (event.button !== 0) return;

    const startX = event.clientX;
    const startY = event.clientY;
    const { pointerId } = event;
    const isTouch = event.pointerType !== "mouse";
    let armed = !isTouch;
    let active = false;

    const acceptedAt = (x: number, y: number) => {
      const target = dropTargetAt(x, y);

      return target && accepts(item, target) ? target : null;
    };

    const show = (x: number, y: number) =>
      setDrag({ item, preview, x, y, target: acceptedAt(x, y) });

    const blockScroll = (touch: TouchEvent) => {
      if (armed) touch.preventDefault();
    };

    const blockMenu = (menu: Event) => {
      if (isTouch) menu.preventDefault();
    };

    const hold = isTouch
      ? globalThis.setTimeout(() => {
          armed = true;
          active = true;
          navigator.vibrate?.(15);
          show(startX, startY);
        }, LONG_PRESS_MS)
      : undefined;

    const move = (moved: PointerEvent) => {
      if (moved.pointerId !== pointerId) return;

      const distance = Math.hypot(
        moved.clientX - startX,
        moved.clientY - startY,
      );

      if (!armed) {
        if (distance >= DRAG_THRESHOLD) cleanUp();

        return;
      }

      if (!active && distance < DRAG_THRESHOLD) return;

      active = true;
      moved.preventDefault();

      if (moved.clientY < EDGE) {
        scrollerAt(moved.clientX, moved.clientY)?.scrollBy(0, -EDGE_SPEED);
      }

      if (moved.clientY > globalThis.innerHeight - EDGE) {
        scrollerAt(moved.clientX, moved.clientY)?.scrollBy(0, EDGE_SPEED);
      }

      show(moved.clientX, moved.clientY);
    };

    const finish = (ended: PointerEvent, isCancelled: boolean) => {
      if (ended.pointerId !== pointerId) return;

      cleanUp();

      if (!active) return;

      const target = isCancelled
        ? null
        : acceptedAt(ended.clientX, ended.clientY);

      if (target) onDrop(item, target);

      setDrag(null);
      swallowNextClick();
    };

    const up = (ended: PointerEvent) => finish(ended, false);

    const cancel = (ended: PointerEvent) => finish(ended, true);

    const cleanUp = () => {
      abort.current = null;
      globalThis.clearTimeout(hold);
      globalThis.removeEventListener("pointermove", move);
      globalThis.removeEventListener("pointerup", up);
      globalThis.removeEventListener("pointercancel", cancel);
      globalThis.removeEventListener("touchmove", blockScroll);
      globalThis.removeEventListener("contextmenu", blockMenu);
      document.body.style.removeProperty("user-select");
    };

    abort.current?.();
    abort.current = () => {
      cleanUp();
      setDrag(null);
    };

    document.body.style.setProperty("user-select", "none");
    globalThis.addEventListener("pointermove", move, { passive: false });
    globalThis.addEventListener("pointerup", up);
    globalThis.addEventListener("pointercancel", cancel);
    globalThis.addEventListener("touchmove", blockScroll, { passive: false });
    globalThis.addEventListener("contextmenu", blockMenu);
  };

  return (
    <TacticDndContext value={{ drag, begin }}>{children}</TacticDndContext>
  );
}

export const useTacticDnd = () => use(TacticDndContext);
