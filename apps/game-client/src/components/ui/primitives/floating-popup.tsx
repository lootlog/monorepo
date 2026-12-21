import {
  useContext,
  useEffect,
  useId,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { getLootlogPortalContainer } from "../theme-boundary";
import {
  placeFloating,
  trackFloating,
  type FloatingAlign,
  type FloatingAnchor,
  type FloatingSide,
} from "./floating";
import {
  isTopLayer,
  LayerContext,
  layerContains,
  openLayer,
  type DismissReason,
  type LayerNode,
} from "./layer";
import { applyRefs } from "./slot";
import { usePresence } from "./use-presence";

type FocusTarget =
  | false
  | RefObject<HTMLElement | null>
  | (() => HTMLElement | null | undefined);

const resolveFocusTarget = (target: FocusTarget | undefined) => {
  if (!target) return null;

  return "current" in target ? target.current : target();
};

type FloatingPositioningProps = {
  side?: FloatingSide;
  align?: FloatingAlign;
  sideOffset?: number;
  alignOffset?: number;
  collisionPadding?: number;
};

export type FloatingPopupProps = ComponentProps<"div"> &
  FloatingPositioningProps & {
    open: boolean;
    getAnchor: () => FloatingAnchor | null | undefined;
    getTrigger?: () => HTMLElement | null | undefined;
    onDismiss: (reason: DismissReason, event: Event) => void;
    positionerClassName?: string;
    initialFocus?: FocusTarget;
    finalFocus?: FocusTarget;
  };

const TABBABLE_SELECTOR =
  'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

function FloatingPopupLayer({
  ending,
  popupRef,
  getAnchor,
  getTrigger,
  onDismiss,
  positionerClassName,
  initialFocus,
  finalFocus,
  side = "bottom",
  align = "center",
  sideOffset = 0,
  alignOffset = 0,
  collisionPadding = 5,
  ref,
  children,
  onBlur,
  ...props
}: Omit<FloatingPopupProps, "open"> & {
  ending: boolean;
  popupRef: RefObject<HTMLDivElement | null>;
}) {
  const parentLayer = useContext(LayerContext);
  const layerId = useId();

  const [layer] = useState<LayerNode>(() => ({
    id: layerId,
    children: new Set(),
  }));

  const positionerRef = useRef<HTMLDivElement>(null);
  const dismiss = useEffectEvent(onDismiss);
  const anchor = useEffectEvent(getAnchor);
  const trigger = useEffectEvent(() => getTrigger?.() ?? null);

  const focusInitially = useEffectEvent(() => {
    const popup = popupRef.current;

    if (!popup || initialFocus === false) return;

    const target =
      resolveFocusTarget(initialFocus) ??
      popup.querySelector<HTMLElement>(TABBABLE_SELECTOR) ??
      popup;

    target.focus({ preventScroll: true });
  });

  const focusFinally = useEffectEvent(() => {
    const popup = popupRef.current;
    const active = document.activeElement;

    if (finalFocus === false) return;

    if (active && active !== document.body && !popup?.contains(active)) return;

    (resolveFocusTarget(finalFocus) ?? trigger())?.focus({
      preventScroll: true,
    });
  });

  const place = useEffectEvent(() => {
    const positioner = positionerRef.current;
    const target = anchor();

    if (positioner && target) {
      placeFloating(positioner, target, {
        side,
        align,
        sideOffset,
        alignOffset,
        collisionPadding,
      });
    }
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- positions the popup against its anchor before paint on every commit, because a retained popup can reopen or be pointed at another anchor without remounting
  useLayoutEffect(() => {
    place();
  });

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- keeps the open popup against its anchor while the page resizes or scrolls
  useLayoutEffect(() => {
    const positioner = positionerRef.current;
    const target = anchor();

    if (ending || !positioner || !target) return undefined;

    return trackFloating(positioner, target, place);
  }, [ending]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- registers the open popup with its parent popup before focus moves into it, so the parent does not read that as focus leaving
  useLayoutEffect(
    () => (ending ? undefined : openLayer(layer, parentLayer)),
    [ending, layer, parentLayer],
  );

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- moves keyboard focus into the popup when it opens and back to its trigger when it closes
  useLayoutEffect(() => {
    if (ending) {
      focusFinally();
    } else {
      focusInitially();
    }
  }, [ending]);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- document listeners that close the open popup on an outside press or Escape
  useEffect(() => {
    if (ending) return undefined;

    const handlePointerDown = (event: PointerEvent) => {
      const { target } = event;

      if (
        !(target instanceof Node) ||
        layerContains(layer, target) ||
        trigger()?.contains(target)
      ) {
        return;
      }

      dismiss("outside-press", event);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !isTopLayer(layer)) return;

      event.stopPropagation();
      dismiss("escape-key", event);
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [ending, layer]);

  return (
    <div ref={positionerRef} className={positionerClassName}>
      <div
        ref={(element) => applyRefs(element, popupRef, ref)}
        tabIndex={-1}
        data-ll-layer={layer.id}
        data-ending-style={ending ? "" : undefined}
        data-open={ending ? undefined : ""}
        {...props}
        onBlur={(event) => {
          onBlur?.(event);

          const next = event.relatedTarget;
          const nativeEvent = event.nativeEvent;

          if (ending || !(next instanceof Node)) return;

          queueMicrotask(() => {
            if (
              popupRef.current &&
              !layerContains(layer, next) &&
              !getTrigger?.()?.contains(next)
            ) {
              onDismiss("focus-out", nativeEvent);
            }
          });
        }}
      >
        <LayerContext.Provider value={layer}>{children}</LayerContext.Provider>
      </div>
    </div>
  );
}

export function FloatingPopup({ open, ...props }: FloatingPopupProps) {
  const { elementRef, ending, mounted } = usePresence<HTMLDivElement>(open);

  if (!mounted) return null;

  return createPortal(
    <FloatingPopupLayer ending={ending} popupRef={elementRef} {...props} />,
    getLootlogPortalContainer() ?? document.body,
  );
}
