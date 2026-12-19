import { createPortal } from "react-dom";
import { cn } from "cn";
import { useTacticDnd } from "./tactic-dnd";

export function TacticDragOverlay() {
  const { drag } = useTacticDnd();

  if (!drag || typeof document === "undefined") return null;

  return createPortal(
    <div
      aria-hidden="true"
      style={{ left: drag.x, top: drag.y }}
      className="pointer-events-none fixed z-100 -translate-x-1/2 -translate-y-1/2"
    >
      <div
        className={cn(
          "rotate-2 rounded-lg px-3 py-1.5 text-sm font-semibold whitespace-nowrap shadow-2xl ring-1 backdrop-blur-sm motion-safe:transition-transform",
          drag.target ? "scale-105" : "opacity-80",
          drag.preview.tone,
        )}
      >
        {drag.preview.label}
      </div>
    </div>,
    document.body,
  );
}
