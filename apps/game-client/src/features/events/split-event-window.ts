import { useWindowsStore } from "@/store/windows.store";
import { measureWindowViewport } from "@/hooks/ui/window-viewport";
import { useEventSelection, type Monster } from "./event-selection";

export function splitEventWindow(
  target: Monster,
  next: Monster,
  button: HTMLElement,
) {
  const state = useWindowsStore.getState();
  const frame = button.closest("[data-ll-draggable-window]");
  const second = state["event-secondary"];

  if (frame && !second.locked) {
    const viewport = measureWindowViewport();
    const rect = frame.getBoundingClientRect();
    const left = rect.left * viewport.scale;
    const right = rect.right * viewport.scale + 8;
    const top = rect.top * viewport.scale;
    const width = second.size.width;
    const fits = right + width <= viewport.width;
    const x = fits ? right : left - 8 - width;

    if (
      x < 0 &&
      !state.events.locked &&
      rect.width * viewport.scale + width + 8 <= viewport.width
    ) {
      state.setPosition("events", { x: width + 8, y: top });
    }

    state.setPosition("event-secondary", { x: Math.max(x, 0), y: top });
  }

  useEventSelection.setState({ targetId: target.id, secondaryId: next.id });
}
