import { useShallow } from "zustand/react/shallow";
import { resolveBottomRightPlacement } from "@/components/draggable-window/window-default-placement";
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

  return {
    pointerEvents: "none",
    position: "absolute",
    translate: "0 -100%",
    zIndex: 0,
    ...placement,
  } as const;
};
