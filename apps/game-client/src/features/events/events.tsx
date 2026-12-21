import { useEventPreferences, alertMode } from "./event-preferences";
import { useWindowsStore } from "@/store/windows.store";
import { useWindowPresence } from "@/hooks/ui/use-window-presence";
import { EventWindows } from "./event-windows";

export const Events = () => {
  const open = useWindowsStore((state) => state.events.open);
  const detached = useWindowsStore((state) => state["event-pins"].open);
  const { shouldRender } = useWindowPresence(open || detached);

  const { values } = useEventPreferences();

  const subscribed = values.pins.some(
    (pin) => alertMode(values, pin) !== "muted",
  );

  return shouldRender || subscribed ? (
    <EventWindows open={open} detached={detached} />
  ) : null;
};
