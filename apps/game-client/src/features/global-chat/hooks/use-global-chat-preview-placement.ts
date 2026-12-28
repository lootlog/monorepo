import { useLayoutEffect, useRef } from "react";
import { observeRuntimeMessages } from "@/lib/margonem-runtime/adapters/legacy-ui-runtime-adapter";
import { useShallow } from "zustand/react/shallow";
import {
  overlaps,
  resolveBottomRightPlacement,
} from "@/components/draggable-window/window-default-placement";
import { useWindowViewport } from "@/hooks/ui/window-viewport";
import { useGameStore } from "@/store/game.store";
import { useWindowsStore } from "@/store/windows.store";

export const useGlobalChatPreviewPlacement = () => {
  const legacy = useGameStore((state) => state.game?.interface === "si");
  const viewport = useWindowViewport();

  const placement = useWindowsStore(
    useShallow((windows) =>
      resolveBottomRightPlacement(
        { width: legacy ? 280 : 320, height: 84 },
        viewport,
        legacy,
        windows,
      ),
    ),
  );

  const anchorRef = useRef<HTMLDivElement>(null);

  // oxlint-disable-next-line lootlog/no-unreasoned-state-sync -- keeps the preview clear of the game's live message layer while mounted
  useLayoutEffect(() => {
    const anchor = anchorRef.current;

    if (!anchor) return;

    return observeRuntimeMessages(anchor, (boxes) => {
      const area = anchor.getBoundingClientRect();
      let offset = 0;

      for (const box of boxes) {
        if (!box.childElementCount) continue;
        const bounds = box.getBoundingClientRect();

        if (!overlaps(area, bounds)) continue;

        if (
          Array.from(box.children).some((line) =>
            overlaps(area, line.getBoundingClientRect()),
          )
        ) {
          offset = Math.max(offset, area.bottom - bounds.top + 6);
        }
      }

      anchor.style.setProperty(
        "--ll-message-offset",
        `${-offset * viewport.scale}px`,
      );
    });
  }, [placement, viewport.scale]);

  return {
    anchorRef,
    style: {
      pointerEvents: "none",
      position: "absolute",
      translate: "0 -100%",
      zIndex: 0,
      ...placement,
    } as const,
  };
};
